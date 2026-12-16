"""Integration tests for announcement detection, fault-tolerant source health, and JSON storage."""

from datetime import date
import tempfile
from pathlib import Path
import unittest

from collector.announcement_detector import detect_announcements
from collector.models import EventRecord
from collector.source_health import preserve_events_from_failed_sources
from collector.storage import load_events, save_collection_outputs


def _ev(eid: str, **kwargs) -> EventRecord:
    defaults = dict(
        event_id=eid,
        title="National Conference on Robotics & Automation",
        organizer="IIT Madras",
        city="Chennai",
        state="Tamil Nadu",
        start_date="2027-10-10",
        end_date="2027-10-12",
        registration_deadline="2027-09-25",
        registration_fee="INR 2000",
        source_url="https://www.iitm.ac.in/happenings/events/ncra",
        source_id="iitm-events",
        first_discovered="2027-08-01T06:17:00+05:30",
        last_verified="2027-08-01T06:17:00+05:30",
        last_updated="2027-08-01T06:17:00+05:30",
    )
    defaults.update(kwargs)
    return EventRecord(**defaults)


class TestPipelineIntegration(unittest.TestCase):
    def test_new_and_updated_announcements_without_repeats(self):
        ref = date(2027, 8, 5)
        ev1 = _ev("evt-ncra")

        # Run 1: newly discovered
        events1, anns1, new1, upd1 = detect_announcements([], [ev1], [], reference_date=ref)
        self.assertEqual(new1, 1)
        self.assertEqual(upd1, 0)
        self.assertEqual(anns1[0].announcement_type, "NEW")

        # Run 2: unchanged -> should NOT emit duplicate announcement
        events2, anns2, new2, upd2 = detect_announcements(events1, [_ev("evt-ncra")], anns1, reference_date=ref)
        self.assertEqual(new2, 0)
        self.assertEqual(upd2, 0)
        self.assertEqual(len(anns2), 1)

        # Run 3: extended registration deadline & brochure released -> UPDATED announcement
        ev_changed = _ev(
            "evt-ncra",
            registration_deadline="2027-10-02",
            brochure_url="https://www.iitm.ac.in/brochures/ncra2027.pdf",
        )
        events3, anns3, new3, upd3 = detect_announcements(events2, [ev_changed], anns2, reference_date=ref)
        self.assertEqual(new3, 0)
        self.assertEqual(upd3, 1)
        self.assertTrue(events3[0].is_updated)
        updated_ann = [a for a in anns3 if a.announcement_type == "UPDATED"]
        self.assertEqual(len(updated_ann), 1)
        changed_fields = {c.field for c in updated_ann[0].changes}
        self.assertIn("registration_deadline", changed_fields)
        self.assertIn("brochure_url", changed_fields)

    def test_failed_source_preserves_previously_verified_events(self):
        prev = [_ev("evt-from-down-site", source_id="nitw-events")]
        newly_collected = [_ev("evt-from-up-site", source_id="iitm-events")]
        merged = preserve_events_from_failed_sources(prev, newly_collected, {"nitw-events"})
        self.assertEqual({e.event_id for e in merged}, {"evt-from-down-site", "evt-from-up-site"})

    def test_storage_atomic_write_and_archive(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            data_dir = root / "data"
            fe_dir = root / "frontend_data"
            cfg_dir = root / "config"
            cfg_dir.mkdir()
            (cfg_dir / "states.json").write_text('{"regions": []}', encoding="utf-8")
            (cfg_dir / "categories.json").write_text('{}', encoding="utf-8")
            (cfg_dir / "settings.json").write_text('{}', encoding="utf-8")

            active = [_ev("evt-active")]
            expired = [_ev("evt-expired", start_date="2026-01-01", end_date="2026-01-02", event_status="Expired")]
            changed, per_file = save_collection_outputs(
                active_events=active,
                newly_expired=expired,
                announcements=[],
                source_statuses={},
                summary={"total_active_events": 1},
                data_dir=data_dir,
                frontend_data_dir=fe_dir,
                config_dir=cfg_dir,
            )
            self.assertTrue(changed)
            self.assertTrue(per_file["events.json"])
            self.assertTrue((fe_dir / "events.json").exists())
            self.assertFalse((fe_dir / "archived_events.json").exists())
            reloaded = load_events(data_dir)
            self.assertEqual(len(reloaded), 1)
            self.assertEqual(reloaded[0].event_id, "evt-active")


if __name__ == "__main__":
    unittest.main()
