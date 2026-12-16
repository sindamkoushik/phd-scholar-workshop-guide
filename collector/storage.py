"""GitHub JSON storage manager, change detection, archival, and frontend data sync."""

from __future__ import annotations

import json
import shutil
from pathlib import Path
from typing import Any, Dict, List, Tuple

from collector.date_manager import format_ist_iso
from collector.models import AnnouncementRecord, EventRecord, SourceConfig

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = REPO_ROOT / "data"
CONFIG_DIR = REPO_ROOT / "config"
FRONTEND_PUBLIC_DATA_DIR = REPO_ROOT / "frontend" / "public" / "data"


def _read_json(path: Path, default: Any) -> Any:
    if not path.exists():
        return default
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def _write_json_if_changed(path: Path, payload: Any) -> bool:
    """Write formatted JSON only if semantic content differs. Returns True if file changed."""
    path.parent.mkdir(parents=True, exist_ok=True)
    serialized = json.dumps(payload, indent=2, ensure_ascii=False) + "\n"
    if path.exists():
        existing = path.read_text(encoding="utf-8")
        if existing == serialized:
            return False
    tmp_path = path.with_suffix(".json.tmp")
    tmp_path.write_text(serialized, encoding="utf-8")
    tmp_path.replace(path)
    return True


def load_settings(config_dir: Path = CONFIG_DIR) -> Dict[str, Any]:
    return _read_json(config_dir / "settings.json", {})


def load_sources(data_dir: Path = DATA_DIR) -> List[SourceConfig]:
    raw = _read_json(data_dir / "sources.json", {"sources": []})
    return [SourceConfig(**item) for item in raw.get("sources", [])]


def load_events(data_dir: Path = DATA_DIR) -> List[EventRecord]:
    raw = _read_json(data_dir / "events.json", {"events": []})
    loaded: List[EventRecord] = []
    for item in raw.get("events", []):
        try:
            loaded.append(EventRecord(**item))
        except Exception:
            continue
    return loaded


def load_archived_events(data_dir: Path = DATA_DIR) -> List[EventRecord]:
    raw = _read_json(data_dir / "archived_events.json", {"events": []})
    loaded: List[EventRecord] = []
    for item in raw.get("events", []):
        try:
            loaded.append(EventRecord(**item))
        except Exception:
            continue
    return loaded


def load_announcements(data_dir: Path = DATA_DIR) -> List[AnnouncementRecord]:
    raw = _read_json(data_dir / "announcements.json", {"announcements": []})
    loaded: List[AnnouncementRecord] = []
    for item in raw.get("announcements", []):
        try:
            loaded.append(AnnouncementRecord(**item))
        except Exception:
            continue
    return loaded


def load_source_statuses(data_dir: Path = DATA_DIR) -> Dict[str, dict]:
    raw = _read_json(data_dir / "source_status.json", {"sources": {}})
    return raw.get("sources", {})


def save_collection_outputs(
    active_events: List[EventRecord],
    newly_expired: List[EventRecord],
    announcements: List[AnnouncementRecord],
    source_statuses: Dict[str, dict],
    summary: Dict[str, int],
    archive_expired: bool = True,
    data_dir: Path = DATA_DIR,
    frontend_data_dir: Path = FRONTEND_PUBLIC_DATA_DIR,
    config_dir: Path = CONFIG_DIR,
) -> Tuple[bool, Dict[str, bool]]:
    """Persist updated datasets atomically and sync public JSON files to frontend/public/data/.

    Returns (any_changed, per_file_changed_map).
    """
    now_iso = format_ist_iso()
    sorted_events = sorted(
        active_events,
        key=lambda e: (e.start_date or "9999-12-31", e.title.lower()),
    )

    events_payload = {
        "schema_version": "1.0.0",
        "timezone": "Asia/Kolkata",
        "last_updated_ist": now_iso,
        "count": len(sorted_events),
        "events": [e.to_dict() for e in sorted_events],
    }

    announcements_payload = {
        "schema_version": "1.0.0",
        "timezone": "Asia/Kolkata",
        "last_updated_ist": now_iso,
        "count": len(announcements),
        "announcements": [a.to_dict() for a in announcements],
    }

    source_status_payload = {
        "schema_version": "1.0.0",
        "last_updated_ist": now_iso,
        "sources": source_statuses,
    }

    metadata_payload = {
        "schema_version": "1.0.0",
        "project_name": "PhD Scholar Workshop & Conference Guide",
        "timezone": "Asia/Kolkata",
        "last_successful_update_ist": now_iso,
        "last_run_status": "success",
        "collection_summary": summary,
        "coverage_notice": (
            "This platform aggregates publicly accessible academic event announcements from a continuously "
            "expanding registry of Indian universities, IITs, NITs, IIITs, IISc, IISERs, government agencies, "
            "private institutions, professional societies, and conference portals. Coverage is transparent and "
            "does not claim to scan every website on the internet."
        ),
    }

    changed: Dict[str, bool] = {}
    changed["events.json"] = _write_json_if_changed(data_dir / "events.json", events_payload)
    changed["announcements.json"] = _write_json_if_changed(data_dir / "announcements.json", announcements_payload)
    changed["source_status.json"] = _write_json_if_changed(data_dir / "source_status.json", source_status_payload)
    changed["metadata.json"] = _write_json_if_changed(data_dir / "metadata.json", metadata_payload)

    if archive_expired and newly_expired:
        existing_archive = load_archived_events(data_dir)
        archive_map = {ev.event_id: ev for ev in existing_archive}
        for exp in newly_expired:
            archive_map[exp.event_id] = exp
        archive_payload = {
            "schema_version": "1.0.0",
            "description": "Non-public archival dataset of expired events removed from active public listings.",
            "last_updated_ist": now_iso,
            "count": len(archive_map),
            "events": [ev.to_dict() for ev in sorted(archive_map.values(), key=lambda x: x.end_date or "", reverse=True)],
        }
        changed["archived_events.json"] = _write_json_if_changed(data_dir / "archived_events.json", archive_payload)

    # Sync public datasets (excluding non-public archived_events.json) into frontend/public/data/
    sync_frontend_public_data(data_dir=data_dir, config_dir=config_dir, frontend_data_dir=frontend_data_dir)
    return any(changed.values()), changed


def sync_frontend_public_data(
    data_dir: Path = DATA_DIR,
    config_dir: Path = CONFIG_DIR,
    frontend_data_dir: Path = FRONTEND_PUBLIC_DATA_DIR,
) -> None:
    """Copy public JSON datasets and config lookups into frontend/public/data/ for GitHub Pages."""
    frontend_data_dir.mkdir(parents=True, exist_ok=True)
    public_data_files = ["events.json", "announcements.json", "sources.json", "source_status.json", "metadata.json"]
    for fname in public_data_files:
        src = data_dir / fname
        if src.exists():
            shutil.copy2(src, frontend_data_dir / fname)

    for cfg_name in ["states.json", "categories.json", "settings.json"]:
        src = config_dir / cfg_name
        if src.exists():
            shutil.copy2(src, frontend_data_dir / cfg_name)
