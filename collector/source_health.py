"""Source health telemetry and fault-tolerant preservation of verified events."""

from __future__ import annotations

from typing import Dict, List, Optional

from collector.date_manager import format_ist_iso
from collector.models import EventRecord, SourceConfig, SourceStatusRecord


class SourceHealthTracker:
    """Tracks availability, extraction success rate, and errors for every registered source."""

    def __init__(self, initial_statuses: Optional[Dict[str, dict]] = None) -> None:
        self.statuses: Dict[str, SourceStatusRecord] = {}
        if initial_statuses:
            for sid, payload in initial_statuses.items():
                try:
                    self.statuses[sid] = SourceStatusRecord(**payload)
                except Exception:
                    continue

    def _ensure(self, source: SourceConfig) -> SourceStatusRecord:
        if source.id not in self.statuses:
            self.statuses[source.id] = SourceStatusRecord(
                source_id=source.id,
                name=source.name,
                url=source.url,
                category=source.category,
                availability="Active" if source.enabled else "Disabled",
            )
        rec = self.statuses[source.id]
        rec.name = source.name
        rec.url = source.url
        rec.category = source.category
        return rec

    def record_success(self, source: SourceConfig, events_collected: int) -> None:
        now_iso = format_ist_iso()
        rec = self._ensure(source)
        rec.last_checked_ist = now_iso
        rec.last_successful_extraction_ist = now_iso
        rec.events_collected_last_run = events_collected
        rec.total_checks += 1
        rec.successful_checks += 1
        rec.consecutive_failures = 0
        rec.availability = "Active"
        rec.last_error = None
        rec.extraction_success_rate = round((rec.successful_checks / rec.total_checks) * 100.0, 1)

    def record_failure(self, source: SourceConfig, error_message: str) -> None:
        now_iso = format_ist_iso()
        rec = self._ensure(source)
        rec.last_checked_ist = now_iso
        rec.events_collected_last_run = 0
        rec.total_checks += 1
        rec.consecutive_failures += 1
        rec.availability = "Temporarily Unavailable"
        rec.last_error = error_message[:300]
        rec.extraction_success_rate = round((rec.successful_checks / rec.total_checks) * 100.0, 1)

    def export_dict(self) -> Dict[str, dict]:
        return {sid: rec.to_dict() for sid, rec in sorted(self.statuses.items())}

    def summary_counts(self, sources: List[SourceConfig]) -> Dict[str, int]:
        active = sum(1 for s in sources if s.enabled)
        succeeded = sum(1 for rec in self.statuses.values() if rec.availability == "Active" and rec.last_checked_ist)
        unavailable = sum(1 for rec in self.statuses.values() if rec.availability == "Temporarily Unavailable")
        return {
            "sources_registered": len(sources),
            "sources_active": active,
            "sources_succeeded": succeeded,
            "sources_temporarily_unavailable": unavailable,
        }


def preserve_events_from_failed_sources(
    previous_events: List[EventRecord],
    newly_collected: List[EventRecord],
    failed_source_ids: set[str],
) -> List[EventRecord]:
    """Ensure temporary website failures NEVER delete previously verified events from those sources."""
    preserved = list(newly_collected)
    existing_ids = {ev.event_id for ev in newly_collected}
    for prev in previous_events:
        if prev.source_id in failed_source_ids and prev.event_id not in existing_ids:
            preserved.append(prev)
            existing_ids.add(prev.event_id)
    return preserved
