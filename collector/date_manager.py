"""Intelligent Asia/Kolkata date parsing, status computation, and expiry management."""

from __future__ import annotations

import re
from datetime import date, datetime, timedelta
from typing import Dict, List, Optional, Tuple
from zoneinfo import ZoneInfo

from dateutil import parser as dateutil_parser

from collector.models import EventRecord

IST = ZoneInfo("Asia/Kolkata")

DATE_RANGE_PATTERNS = [
    # e.g., 15-17 March 2027 or 15 - 17 Mar 2027
    re.compile(
        r"\b(\d{1,2})\s*(?:-|to|–|—)\s*(\d{1,2})\s+([A-Za-z]{3,9})[,\s]+(\d{4})\b",
        re.IGNORECASE,
    ),
    # e.g., March 15-17, 2027
    re.compile(
        r"\b([A-Za-z]{3,9})\s+(\d{1,2})\s*(?:-|to|–|—)\s*(\d{1,2})[,\s]+(\d{4})\b",
        re.IGNORECASE,
    ),
    # e.g., 28 Feb - 2 Mar 2027
    re.compile(
        r"\b(\d{1,2}\s+[A-Za-z]{3,9})\s*(?:-|to|–|—)\s*(\d{1,2}\s+[A-Za-z]{3,9})[,\s]+(\d{4})\b",
        re.IGNORECASE,
    ),
    # e.g., 2027-03-15 to 2027-03-17
    re.compile(
        r"\b(\d{4}-\d{2}-\d{2})\s*(?:to|-|–|—)\s*(\d{4}-\d{2}-\d{2})\b",
        re.IGNORECASE,
    ),
    # e.g., 15/03/2027 - 17/03/2027
    re.compile(
        r"\b(\d{1,2}[/-]\d{1,2}[/-]\d{4})\s*(?:to|-|–|—)\s*(\d{1,2}[/-]\d{1,2}[/-]\d{4})\b",
        re.IGNORECASE,
    ),
]


def now_ist() -> datetime:
    """Return the current datetime in Asia/Kolkata (IST)."""
    return datetime.now(IST)


def today_ist() -> date:
    """Return today's date in Asia/Kolkata (IST)."""
    return now_ist().date()


def format_ist_iso(dt: Optional[datetime] = None) -> str:
    """Format a datetime as ISO-8601 string in IST."""
    target = dt.astimezone(IST) if dt else now_ist()
    return target.isoformat(timespec="seconds")


def parse_date_string(raw: Optional[str]) -> Optional[date]:
    """Parse a date string safely using Indian DD/MM/YYYY preference when ambiguous."""
    if not raw or not isinstance(raw, str):
        return None
    cleaned = raw.strip()
    if not cleaned or cleaned.lower() in {"not announced", "tbd", "tba", "n/a", "none", "null"}:
        return None

    # ISO YYYY-MM-DD fast path
    iso_match = re.match(r"^(\d{4})-(\d{2})-(\d{2})", cleaned)
    if iso_match:
        try:
            return date(int(iso_match.group(1)), int(iso_match.group(2)), int(iso_match.group(3)))
        except ValueError:
            return None

    # Remove ordinal suffixes (1st, 2nd, 3rd, 4th)
    cleaned = re.sub(r"(\d{1,2})(st|nd|rd|th)\b", r"\1", cleaned, flags=re.IGNORECASE)
    try:
        parsed = dateutil_parser.parse(cleaned, dayfirst=True, fuzzy=True)
        if 2000 <= parsed.year <= 2100:
            return parsed.date()
    except (ValueError, OverflowError, TypeError):
        return None
    return None


def extract_date_range(text: str) -> Tuple[Optional[str], Optional[str]]:
    """Extract (start_date, end_date) in YYYY-MM-DD from natural text."""
    if not text:
        return None, None

    # Pattern 1: 15-17 March 2027
    m = DATE_RANGE_PATTERNS[0].search(text)
    if m:
        d1, d2, month, year = m.groups()
        s = parse_date_string(f"{d1} {month} {year}")
        e = parse_date_string(f"{d2} {month} {year}")
        if s and e:
            return s.isoformat(), e.isoformat()

    # Pattern 2: March 15-17, 2027
    m = DATE_RANGE_PATTERNS[1].search(text)
    if m:
        month, d1, d2, year = m.groups()
        s = parse_date_string(f"{d1} {month} {year}")
        e = parse_date_string(f"{d2} {month} {year}")
        if s and e:
            return s.isoformat(), e.isoformat()

    # Pattern 3: 28 Feb - 2 Mar 2027
    m = DATE_RANGE_PATTERNS[2].search(text)
    if m:
        p1, p2, year = m.groups()
        s = parse_date_string(f"{p1} {year}")
        e = parse_date_string(f"{p2} {year}")
        if s and e:
            return s.isoformat(), e.isoformat()

    # Pattern 4 & 5: explicit two-date ranges
    for pat in DATE_RANGE_PATTERNS[3:]:
        m = pat.search(text)
        if m:
            s = parse_date_string(m.group(1))
            e = parse_date_string(m.group(2))
            if s and e:
                return s.isoformat(), e.isoformat()

    # Fallback: single date match
    single_pat = re.compile(
        r"\b(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{4}|\d{1,2}\s+[A-Za-z]{3,9}[,\s]+\d{4}|[A-Za-z]{3,9}\s+\d{1,2}[,\s]+\d{4})\b"
    )
    m = single_pat.search(text)
    if m:
        s = parse_date_string(m.group(1))
        if s:
            return s.isoformat(), None

    return None, None


def evaluate_event_dates(
    event: EventRecord,
    reference_date: Optional[date] = None,
    approaching_days: int = 7,
) -> EventRecord:
    """Compute event_status, registration_status, paper_submission_status, and inferred end dates.

    Rules enforced:
    - Uses Asia/Kolkata reference_date if not supplied.
    - If a one-day event has only start_date, end_date is inferred = start_date with end_date_inferred=True.
    - If both start_date and end_date are missing/unparseable, marks date_uncertain=True and keeps
      event_status="Upcoming" (never auto-deletes uncertain events).
    - Registration or paper deadline expiry NEVER marks an upcoming/ongoing event as Expired.
    """
    ref = reference_date or today_ist()
    start_d = parse_date_string(event.start_date)
    end_d = parse_date_string(event.end_date)

    # Normalize start/end
    if start_d and not end_d:
        end_d = start_d
        event.end_date = end_d.isoformat()
        event.end_date_inferred = True
        event.date_uncertain = False
    elif start_d and end_d:
        if end_d < start_d:
            # Swap if inverted by noisy source
            start_d, end_d = end_d, start_d
        event.start_date = start_d.isoformat()
        event.end_date = end_d.isoformat()
        event.date_uncertain = False
    elif not start_d and end_d:
        start_d = end_d
        event.start_date = start_d.isoformat()
        event.end_date = end_d.isoformat()
        event.date_uncertain = True
    else:
        event.date_uncertain = True
        event.event_status = "Upcoming"

    # Compute primary event status strictly from event start_d / end_d
    if start_d and end_d:
        if ref > end_d:
            event.event_status = "Expired"
        elif start_d <= ref <= end_d:
            event.event_status = "Ongoing"
        else:
            event.event_status = "Upcoming"

    # Evaluate registration deadline
    reg_d = parse_date_string(event.registration_deadline)
    reg_approaching = False
    if reg_d:
        event.registration_deadline = reg_d.isoformat()
        if ref > reg_d:
            event.registration_status = "Registration closed"
        elif (reg_d - ref) <= timedelta(days=approaching_days):
            event.registration_status = "Deadline approaching"
            reg_approaching = True
        else:
            event.registration_status = "Registration open"
    else:
        event.registration_status = (
            "Registration open" if event.registration_url and event.event_status != "Expired" else "Not announced"
        )

    # Evaluate paper / abstract submission deadline
    paper_d = parse_date_string(event.paper_submission_deadline) or parse_date_string(event.abstract_deadline)
    paper_approaching = False
    if paper_d:
        if ref > paper_d:
            event.paper_submission_status = "Paper submission closed"
        elif (paper_d - ref) <= timedelta(days=approaching_days):
            event.paper_submission_status = "Deadline approaching"
            paper_approaching = True
        else:
            event.paper_submission_status = "Paper submission open"
    else:
        event.paper_submission_status = "Not announced"

    event.deadline_approaching = (reg_approaching or paper_approaching) and event.event_status != "Expired"
    return event


def partition_expired_events(
    events: List[EventRecord],
    reference_date: Optional[date] = None,
    approaching_days: int = 7,
) -> Tuple[List[EventRecord], List[EventRecord]]:
    """Split events into (active_events, expired_events).

    Only events whose end_date has strictly passed (event_status == 'Expired' and not date_uncertain)
    are removed from the active dataset.
    """
    active: List[EventRecord] = []
    expired: List[EventRecord] = []
    ref = reference_date or today_ist()

    for ev in events:
        evaluated = evaluate_event_dates(ev, reference_date=ref, approaching_days=approaching_days)
        if evaluated.event_status == "Expired" and not evaluated.date_uncertain:
            expired.append(evaluated)
        else:
            active.append(evaluated)

    return active, expired


def is_within_days(iso_timestamp: Optional[str], days: int, reference_date: Optional[date] = None) -> bool:
    """Return True if an ISO timestamp falls within `days` of reference_date in IST."""
    if not iso_timestamp:
        return False
    parsed = parse_date_string(iso_timestamp)
    if not parsed:
        return False
    ref = reference_date or today_ist()
    delta = (ref - parsed).days
    return 0 <= delta <= days
