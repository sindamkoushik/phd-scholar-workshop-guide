"""Intelligent multi-signal duplicate detection and record merging."""

from __future__ import annotations

import hashlib
import re
from difflib import SequenceMatcher
from typing import Dict, List, Optional, Tuple
from urllib.parse import urlparse

from collector.date_manager import parse_date_string
from collector.models import EventRecord

try:
    from rapidfuzz import fuzz as _rapidfuzz

    def _title_similarity(a: str, b: str) -> float:
        return float(_rapidfuzz.token_sort_ratio(a, b))
except ImportError:
    def _title_similarity(a: str, b: str) -> float:
        na = " ".join(sorted(a.split()))
        nb = " ".join(sorted(b.split()))
        return SequenceMatcher(None, na, nb).ratio() * 100.0


def normalize_for_match(text: Optional[str]) -> str:
    """Lowercase alphanumeric normalization for deterministic IDs and fuzzy matching."""
    if not text:
        return ""
    cleaned = re.sub(r"[^a-z0-9\s]", " ", text.lower())
    return re.sub(r"\s+", " ", cleaned).strip()


def canonical_url(url: Optional[str]) -> str:
    """Normalize URL by stripping trailing slashes, query utm params, and fragments."""
    if not url:
        return ""
    parsed = urlparse(url.strip().lower())
    host = parsed.netloc.replace("www.", "")
    path = parsed.path.rstrip("/")
    return f"{host}{path}"


def generate_event_id(
    title: str,
    organizer: str = "",
    start_date: Optional[str] = None,
    city: str = "",
) -> str:
    """Generate a deterministic, human-readable event ID."""
    norm_title = normalize_for_match(title)[:80]
    norm_org = normalize_for_match(organizer if organizer.lower() != "not announced" else "")[:40]
    norm_city = normalize_for_match(city if city.lower() != "not announced" else "")[:30]
    date_part = (start_date or "undated")[:10]
    seed = f"{norm_title}|{norm_org}|{date_part}|{norm_city}"
    digest = hashlib.sha256(seed.encode("utf-8")).hexdigest()[:12]
    return f"evt-{date_part.replace('-', '')}-{digest}"


def is_duplicate_event(
    a: EventRecord,
    b: EventRecord,
    title_threshold: float = 84.0,
    date_tolerance_days: int = 1,
) -> bool:
    """Determine if two EventRecords represent the same real-world academic event.

    Safeguard: Never merges two different events solely because their titles are similar.
    Requires corroborating date/location/organizer/URL signals.
    """
    # 1. Exact official event website or registration URL match (strongest signal)
    url_a = canonical_url(a.event_website or a.registration_url)
    url_b = canonical_url(b.event_website or b.registration_url)
    if url_a and url_b and url_a == url_b:
        # Still guard against portal root pages hosting multiple events by checking title
        if _title_similarity(normalize_for_match(a.title), normalize_for_match(b.title)) >= 65.0:
            return True

    # 2. Exact source URL + high title similarity
    if canonical_url(a.source_url) == canonical_url(b.source_url):
        if _title_similarity(normalize_for_match(a.title), normalize_for_match(b.title)) >= 80.0:
            return True

    # 3. Title similarity check
    sim = _title_similarity(normalize_for_match(a.title), normalize_for_match(b.title))
    if sim < title_threshold:
        return False

    # 4. Date compatibility check — distinct dates mean distinct editions/events
    d_a = parse_date_string(a.start_date)
    d_b = parse_date_string(b.start_date)
    if d_a and d_b:
        if abs((d_a - d_b).days) > date_tolerance_days:
            return False
        dates_match = True
    else:
        dates_match = False

    # 5. Location / Organizer corroboration
    city_a = normalize_for_match(a.city)
    city_b = normalize_for_match(b.city)
    same_city = bool(city_a and city_b and city_a != "not announced" and city_a == city_b)
    different_cities = bool(
        city_a
        and city_b
        and city_a not in {"not announced", "online"}
        and city_b not in {"not announced", "online"}
        and city_a != city_b
    )
    if different_cities:
        return False

    org_a = normalize_for_match(a.organizer)
    org_b = normalize_for_match(b.organizer)
    same_org = bool(
        org_a
        and org_b
        and org_a != "not announced"
        and _title_similarity(org_a, org_b) >= 75.0
    )

    # Require at least one strong corroborator alongside title similarity
    if dates_match and (same_city or same_org or sim >= 92.0):
        return True
    if same_org and same_city and not (d_a and d_b):
        return True
    return False


def _choose_better_value(primary_val: Optional[str], secondary_val: Optional[str]) -> Optional[str]:
    """Keep primary value unless it is missing/'Not announced' and secondary has real data."""
    if primary_val and primary_val.strip().lower() not in {"", "not announced"}:
        return primary_val
    if secondary_val and secondary_val.strip().lower() not in {"", "not announced"}:
        return secondary_val
    return primary_val


def merge_event_records(first: EventRecord, second: EventRecord) -> EventRecord:
    """Merge two duplicate EventRecords, preferring the higher-priority official organizer source."""
    if second.official_priority > first.official_priority:
        primary, secondary = second.model_copy(deep=True) if hasattr(second, "model_copy") else second.copy(deep=True), first
    else:
        primary, secondary = first.model_copy(deep=True) if hasattr(first, "model_copy") else first.copy(deep=True), second

    # Fill missing fields from secondary without overwriting official data
    for field in [
        "organizer",
        "host_institution",
        "city",
        "state",
        "venue",
        "registration_fee",
        "eligibility",
        "contact_info",
    ]:
        setattr(primary, field, _choose_better_value(getattr(primary, field), getattr(secondary, field)) or "Not announced")

    for opt_field in [
        "start_date",
        "end_date",
        "registration_deadline",
        "abstract_deadline",
        "paper_submission_deadline",
        "brochure_url",
        "registration_url",
        "event_website",
    ]:
        if not getattr(primary, opt_field) and getattr(secondary, opt_field):
            setattr(primary, opt_field, getattr(secondary, opt_field))

    if primary.is_free is None and secondary.is_free is not None:
        primary.is_free = secondary.is_free
    if primary.latitude is None and secondary.latitude is not None:
        primary.latitude = secondary.latitude
        primary.longitude = secondary.longitude

    # Union list fields preserving order
    for list_field in ["target_audience", "main_topics", "resource_persons"]:
        merged_list = list(dict.fromkeys(getattr(primary, list_field) + getattr(secondary, list_field)))
        setattr(primary, list_field, merged_list)

    # Combine scholar opportunity flags (logical OR)
    for flag in [
        "free_registration",
        "travel_grant",
        "accommodation",
        "student_discount",
        "paper_presentation",
        "participation_certificate",
    ]:
        if getattr(secondary.scholar_opportunities, flag):
            setattr(primary.scholar_opportunities, flag, True)

    # Retain additional sources
    extra_urls = set(primary.additional_sources) | set(secondary.additional_sources)
    if secondary.source_url and secondary.source_url != primary.source_url:
        extra_urls.add(secondary.source_url)
    primary.additional_sources = sorted(extra_urls)

    # Preserve earliest first_discovered and latest last_verified
    primary.first_discovered = min(primary.first_discovered, secondary.first_discovered)
    primary.last_verified = max(primary.last_verified, secondary.last_verified)
    primary.last_updated = max(primary.last_updated, secondary.last_updated)

    if primary.verification_status != "Verified" and secondary.verification_status == "Verified":
        primary.verification_status = "Verified"

    return primary


def deduplicate_events(
    events: List[EventRecord],
    title_threshold: float = 84.0,
    date_tolerance_days: int = 1,
) -> Tuple[List[EventRecord], int]:
    """Consolidate duplicate EventRecords across sources. Returns (unique_events, merged_count)."""
    unique: List[EventRecord] = []
    merged_count = 0

    for candidate in events:
        matched_idx: Optional[int] = None
        for idx, existing in enumerate(unique):
            if is_duplicate_event(existing, candidate, title_threshold, date_tolerance_days):
                matched_idx = idx
                break

        if matched_idx is not None:
            unique[matched_idx] = merge_event_records(unique[matched_idx], candidate)
            merged_count += 1
        else:
            unique.append(candidate)

    return unique, merged_count
