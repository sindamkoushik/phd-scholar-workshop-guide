"""Main orchestrator for daily automated All-India academic event collection."""

from __future__ import annotations

import argparse
import logging
import os
import sys
from typing import List, Set

import requests

from collector.announcement_detector import detect_announcements
from collector.date_manager import format_ist_iso, partition_expired_events, today_ist
from collector.deduplicator import deduplicate_events
from collector.discovery import build_discovered_sources, get_configured_providers, inspect_sitemap_for_events
from collector.extractors import extract_html_events, extract_rss_atom_events
from collector.models import EventRecord, SourceConfig
from collector.scraper import PoliteScraper
from collector.source_health import SourceHealthTracker, preserve_events_from_failed_sources
from collector.storage import (
    load_announcements,
    load_events,
    load_settings,
    load_source_statuses,
    load_sources,
    save_collection_outputs,
)
from collector.validator import validate_event

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
)
logger = logging.getLogger("phd-collector")


def send_optional_notification(message: str) -> None:
    """Send an optional failure/status alert via webhook (NOTIFICATION_WEBHOOK_URL secret)."""
    webhook = os.getenv("NOTIFICATION_WEBHOOK_URL", "").strip()
    if not webhook:
        return
    try:
        requests.post(webhook, json={"text": message, "content": message}, timeout=10)
    except requests.RequestException as exc:
        logger.warning("Failed to send notification webhook: %s", exc)


def collect_from_source(source: SourceConfig, scraper: PoliteScraper) -> tuple[List[EventRecord], str | None]:
    """Fetch and extract events from a single SourceConfig without crashing the pipeline."""
    try:
        if source.discovery_method == "sitemap":
            urls = inspect_sitemap_for_events(source.url, scraper)
            extracted: List[EventRecord] = []
            for target_url in urls:
                res = scraper.fetch(target_url)
                if not res.error and res.content:
                    extracted.extend(extract_html_events(res.content, res.url, source))
            return extracted, None

        res = scraper.fetch(source.url)
        if res.error:
            return [], res.error
        if res.not_modified:
            return [], None

        if source.discovery_method == "rss" or "xml" in res.content_type.lower():
            events = extract_rss_atom_events(res.content, res.url, source)
        else:
            events = extract_html_events(res.content, res.url, source)
        return events, None
    except Exception as exc:
        return [], f"Unexpected extraction error: {type(exc).__name__}: {exc}"


def run_collection(
    dry_run: bool = False,
    only_source_id: str | None = None,
    skip_search: bool = False,
    recheck_only: bool = False,
) -> int:
    """Execute the complete fault-tolerant discovery, extraction, validation, deduplication, and expiry pipeline."""
    settings = load_settings()
    http_cfg = settings.get("http", {})
    dedup_cfg = settings.get("deduplication", {})
    search_cfg = settings.get("search_discovery", {})

    scraper = PoliteScraper(
        user_agent=http_cfg.get("user_agent", "PhDScholarWorkshopGuideBot/1.0"),
        timeout_seconds=int(http_cfg.get("timeout_seconds", 20)),
        min_delay_seconds=float(http_cfg.get("min_delay_seconds", 1.5)),
        max_retries=int(http_cfg.get("max_retries", 3)),
        respect_robots_txt=bool(http_cfg.get("respect_robots_txt", True)),
    )

    registered_sources = load_sources()
    previous_events = load_events()
    existing_announcements = load_announcements()
    health_tracker = SourceHealthTracker(load_source_statuses())

    active_sources = [s for s in registered_sources if s.enabled]
    if only_source_id:
        active_sources = [s for s in active_sources if s.id == only_source_id]

    raw_collected: List[EventRecord] = []
    failed_source_ids: Set[str] = set()
    websites_checked = 0
    failed_attempts = 0

    # 1. Scan registered sources
    if not recheck_only:
        logger.info("Scanning %d registered Indian academic sources...", len(active_sources))
        for src in active_sources:
            websites_checked += 1
            events, err = collect_from_source(src, scraper)
            if err:
                failed_attempts += 1
                failed_source_ids.add(src.id)
                health_tracker.record_failure(src, err)
                logger.warning("Source failed [%s]: %s", src.id, err)
            else:
                health_tracker.record_success(src, len(events))
                raw_collected.extend(events)
                logger.info("Source OK [%s]: extracted %d candidate records", src.id, len(events))

    # 2. Pluggable search API discovery (uses GitHub Secrets when configured)
    if not skip_search and not recheck_only and search_cfg.get("enabled", True):
        providers = get_configured_providers()
        if providers:
            existing_urls = {s.url for s in registered_sources}
            all_hits = []
            for provider in providers:
                for query in search_cfg.get("queries", []):
                    hits = provider.search(query, max_results=int(search_cfg.get("max_results_per_query", 10)))
                    all_hits.extend(hits)
            discovered_sources = build_discovered_sources(all_hits, existing_urls)
            logger.info("Search APIs discovered %d additional candidate pages.", len(discovered_sources))
            for dsrc in discovered_sources[:30]:
                websites_checked += 1
                events, err = collect_from_source(dsrc, scraper)
                if not err:
                    raw_collected.extend(events)
        else:
            logger.info("No external search API keys configured; running registered source monitors only.")

    # 3. Recheck previously discovered event pages for updates (dates/fees/deadlines/brochures)
    rechecked_urls: Set[str] = set()
    for prev_ev in previous_events:
        target_url = prev_ev.event_website or prev_ev.source_url
        if not target_url or target_url in rechecked_urls or prev_ev.source_id in failed_source_ids:
            continue
        rechecked_urls.add(target_url)
        recheck_src = SourceConfig(
            id=prev_ev.source_id,
            name=prev_ev.organizer,
            url=target_url,
            category="Recheck",
            institution_type=prev_ev.organizer_type,
            discovery_method="html",
            state=prev_ev.state,
            official_priority=prev_ev.official_priority,
        )
        refreshed, err = collect_from_source(recheck_src, scraper)
        if not err and refreshed:
            raw_collected.extend(refreshed)

    # 4. Validate and sanitize every collected record
    validated: List[EventRecord] = []
    rejected_count = 0
    for candidate in raw_collected:
        is_valid, reasons, cleaned = validate_event(candidate)
        if is_valid:
            validated.append(cleaned)
        else:
            rejected_count += 1
            logger.debug("Rejected malformed record '%s': %s", candidate.title, "; ".join(reasons))

    # 5. Preserve previously verified events for any temporarily unavailable sources
    combined_candidates = preserve_events_from_failed_sources(previous_events, validated, failed_source_ids)

    # 6. Intelligent deduplication (prefers official organizer page)
    unique_events, duplicates_merged = deduplicate_events(
        combined_candidates,
        title_threshold=float(dedup_cfg.get("title_similarity_threshold", 84.0)),
        date_tolerance_days=int(dedup_cfg.get("date_tolerance_days", 1)),
    )

    # 7. Asia/Kolkata date evaluation and automatic expiry removal
    approaching_days = int(settings.get("deadline_approaching_days", 7))
    ref_today = today_ist()
    active_events, expired_events = partition_expired_events(
        unique_events,
        reference_date=ref_today,
        approaching_days=approaching_days,
    )

    # 8. Detect NEW discoveries and meaningful UPDATED changes
    retention_days = int(settings.get("announcement_retention_days", 30))
    annotated_events, updated_announcements, new_count, updated_count = detect_announcements(
        previous_events=previous_events,
        current_events=active_events,
        existing_announcements=existing_announcements,
        retention_days=retention_days,
        reference_date=ref_today,
    )

    health_summary = health_tracker.summary_counts(registered_sources)
    summary = {
        "websites_checked": websites_checked,
        **health_summary,
        "failed_extraction_attempts": failed_attempts,
        "total_active_events": len(annotated_events),
        "new_events_discovered": new_count,
        "updated_events": updated_count,
        "expired_events_removed": len(expired_events),
        "duplicates_merged": duplicates_merged,
    }

    logger.info(
        "Collection complete (%s IST) | Checked: %d | Active: %d | New: %d | Updated: %d | Expired removed: %d | Duplicates merged: %d | Rejected: %d | Failed sources: %d",
        format_ist_iso(),
        websites_checked,
        len(annotated_events),
        new_count,
        updated_count,
        len(expired_events),
        duplicates_merged,
        rejected_count,
        failed_attempts,
    )

    if dry_run:
        logger.info("Dry-run enabled; no JSON files were modified.")
        return 0

    any_changed, per_file = save_collection_outputs(
        active_events=annotated_events,
        newly_expired=expired_events,
        announcements=updated_announcements,
        source_statuses=health_tracker.export_dict(),
        summary=summary,
        archive_expired=bool(settings.get("archive_expired_events", True)),
    )
    logger.info("Storage write status: any_changed=%s | files=%s", any_changed, per_file)

    if websites_checked > 0 and failed_attempts == websites_checked:
        send_optional_notification(
            f"[PhD Scholar Workshop Guide] Warning: all {websites_checked} checked sources failed during run at {format_ist_iso()}."
        )
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="PhD Scholar Workshop & Conference Guide - Automated Event Collector")
    parser.add_argument("--dry-run", action="store_true", help="Run collection without writing JSON files.")
    parser.add_argument("--source-id", type=str, default=None, help="Run collection for a single registered source ID.")
    parser.add_argument("--skip-search", action="store_true", help="Skip external search API discovery.")
    parser.add_argument("--recheck-only", action="store_true", help="Only recheck previously discovered event pages.")
    args = parser.parse_args()
    return run_collection(
        dry_run=args.dry_run,
        only_source_id=args.source_id,
        skip_search=args.skip_search,
        recheck_only=args.recheck_only,
    )


if __name__ == "__main__":
    sys.exit(main())
