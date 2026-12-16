"""New discovery and meaningful change detection for Latest Discoveries & Announcements."""

from __future__ import annotations

import hashlib
from datetime import date
from typing import Dict, List, Optional, Tuple

from collector.date_manager import format_ist_iso, is_within_days, today_ist
from collector.models import AnnouncementChange, AnnouncementRecord, EventRecord

TRACKED_FIELDS: Dict[str, str] = {
    "start_date": "Start date",
    "end_date": "End date",
    "venue": "Venue",
    "city": "City",
    "mode": "Event mode",
    "registration_fee": "Registration fee",
    "registration_deadline": "Registration deadline",
    "abstract_deadline": "Abstract submission deadline",
    "paper_submission_deadline": "Paper submission deadline",
    "brochure_url": "Official brochure",
    "registration_url": "Registration link",
}


def _norm(val: Optional[str]) -> str:
    if not val:
        return ""
    s = str(val).strip()
    return "" if s.lower() == "not announced" else s


def detect_announcements(
    previous_events: List[EventRecord],
    current_events: List[EventRecord],
    existing_announcements: List[AnnouncementRecord],
    retention_days: int = 30,
    reference_date: Optional[date] = None,
) -> Tuple[List[EventRecord], List[AnnouncementRecord], int, int]:
    """Compare previous and current active events to emit NEW and UPDATED announcements.

    Guarantees:
    - Unchanged events are never repeatedly emitted as NEW or UPDATED.
    - Existing announcements within `retention_days` are preserved and deduplicated by announcement_id.
    Returns (annotated_events, updated_announcements, new_count, updated_count).
    """
    now_iso = format_ist_iso()
    ref = reference_date or today_ist()
    prev_map: Dict[str, EventRecord] = {ev.event_id: ev for ev in previous_events}
    new_announcements: List[AnnouncementRecord] = []
    new_count = 0
    updated_count = 0

    for ev in current_events:
        prev = prev_map.get(ev.event_id)
        if prev is None:
            ev.is_new = True
            ev.is_updated = False
            new_count += 1
            ann_id = f"ann-new-{ev.event_id}"
            new_announcements.append(
                AnnouncementRecord(
                    announcement_id=ann_id,
                    event_id=ev.event_id,
                    announcement_type="NEW",
                    event_title=ev.title,
                    organizer=ev.organizer,
                    category=ev.category,
                    state=ev.state,
                    summary=f"Newly discovered {ev.category.lower()} organized by {ev.organizer}.",
                    changes=[],
                    first_discovered=ev.first_discovered,
                    last_updated=ev.last_updated,
                    source_url=ev.source_url,
                    event_website=ev.event_website,
                )
            )
            continue

        # Preserve original first_discovered timestamp
        ev.first_discovered = prev.first_discovered
        changes: List[AnnouncementChange] = []

        for field_name, label in TRACKED_FIELDS.items():
            old_v = _norm(getattr(prev, field_name))
            new_v = _norm(getattr(ev, field_name))
            if new_v and old_v != new_v:
                changes.append(
                    AnnouncementChange(
                        field=field_name,
                        label=label,
                        old_value=old_v or "Not announced",
                        new_value=new_v,
                    )
                )

        # Check newly announced speakers / resource persons
        if len(ev.resource_persons) > len(prev.resource_persons) and ev.resource_persons:
            changes.append(
                AnnouncementChange(
                    field="resource_persons",
                    label="Speakers / Resource persons",
                    old_value=", ".join(prev.resource_persons) or "Not announced",
                    new_value=", ".join(ev.resource_persons),
                )
            )

        if changes:
            ev.is_new = False
            ev.is_updated = True
            ev.last_updated = now_iso
            updated_count += 1
            changed_labels = ", ".join(c.label for c in changes[:4])
            if len(changes) > 4:
                changed_labels += f" (+{len(changes) - 4} more)"
            change_hash = hashlib.sha256(
                f"{ev.event_id}|{[(c.field, c.new_value) for c in changes]}".encode("utf-8")
            ).hexdigest()[:10]
            new_announcements.append(
                AnnouncementRecord(
                    announcement_id=f"ann-upd-{ev.event_id}-{change_hash}",
                    event_id=ev.event_id,
                    announcement_type="UPDATED",
                    event_title=ev.title,
                    organizer=ev.organizer,
                    category=ev.category,
                    state=ev.state,
                    summary=f"Updated: {changed_labels}.",
                    changes=changes,
                    first_discovered=ev.first_discovered,
                    last_updated=ev.last_updated,
                    source_url=ev.source_url,
                    event_website=ev.event_website,
                )
            )
        else:
            # Unchanged event: retain previous last_updated and clear transient badges if older than 2 days
            ev.last_updated = prev.last_updated
            ev.is_new = is_within_days(ev.first_discovered, 2, reference_date=ref)
            ev.is_updated = False

    # Merge with existing announcements, pruning expired event announcements or stale ones
    active_ids = {ev.event_id for ev in current_events}
    merged_map: Dict[str, AnnouncementRecord] = {}
    for ann in existing_announcements:
        if ann.event_id in active_ids and is_within_days(ann.last_updated, retention_days, reference_date=ref):
            merged_map[ann.announcement_id] = ann
    for ann in new_announcements:
        merged_map[ann.announcement_id] = ann

    merged_list = sorted(
        merged_map.values(),
        key=lambda item: item.last_updated,
        reverse=True,
    )
    return current_events, merged_list, new_count, updated_count
