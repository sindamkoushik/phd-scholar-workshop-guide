"""Tests for multi-signal duplicate detection and official-source-preferred merging."""

import unittest

from collector.deduplicator import deduplicate_events, generate_event_id, is_duplicate_event
from collector.models import EventRecord


def _ev(**kwargs) -> EventRecord:
    defaults = dict(
        event_id="evt-1",
        title="International Conference on Signal Processing and AI",
        organizer="NIT Warangal",
        city="Warangal",
        state="Telangana",
        start_date="2027-06-10",
        end_date="2027-06-12",
        source_url="https://www.nitw.ac.in/events/icspai",
        official_priority=10,
        first_discovered="2027-02-01T06:17:00+05:30",
        last_verified="2027-02-01T06:17:00+05:30",
        last_updated="2027-02-01T06:17:00+05:30",
    )
    defaults.update(kwargs)
    return EventRecord(**defaults)


class TestDeduplication(unittest.TestCase):
    def test_deterministic_event_id(self):
        id1 = generate_event_id("National Workshop on IoT", "IIT Madras", "2027-05-10", "Chennai")
        id2 = generate_event_id("National Workshop on IoT!", "IIT Madras", "2027-05-10", "Chennai")
        self.assertEqual(id1, id2)

    def test_merges_duplicate_preferring_official_source(self):
        portal_copy = _ev(
            event_id="evt-portal",
            source_url="https://www.allconferencealert.com/event/12345",
            official_priority=3,
            brochure_url="https://www.nitw.ac.in/brochures/icspai.pdf",
            registration_fee="INR 2500",
        )
        official_copy = _ev(
            event_id="evt-official",
            source_url="https://www.nitw.ac.in/events/icspai",
            official_priority=10,
            brochure_url=None,
            registration_fee="Not announced",
        )
        unique, merged_count = deduplicate_events([portal_copy, official_copy])
        self.assertEqual(len(unique), 1)
        self.assertEqual(merged_count, 1)
        merged = unique[0]
        self.assertEqual(merged.source_url, "https://www.nitw.ac.in/events/icspai")
        self.assertEqual(merged.brochure_url, "https://www.nitw.ac.in/brochures/icspai.pdf")
        self.assertEqual(merged.registration_fee, "INR 2500")
        self.assertIn("https://www.allconferencealert.com/event/12345", merged.additional_sources)

    def test_does_not_merge_similar_titles_with_different_dates_or_cities(self):
        ev_a = _ev(
            event_id="evt-a",
            title="National Workshop on Machine Learning",
            organizer="IIT Delhi",
            city="New Delhi",
            start_date="2027-06-10",
            source_url="https://home.iitd.ac.in/ml-june",
        )
        ev_b = _ev(
            event_id="evt-b",
            title="National Workshop on Machine Learning",
            organizer="IIT Bombay",
            city="Mumbai",
            start_date="2027-08-15",
            source_url="https://www.iitb.ac.in/ml-aug",
        )
        self.assertFalse(is_duplicate_event(ev_a, ev_b))
        unique, merged = deduplicate_events([ev_a, ev_b])
        self.assertEqual(len(unique), 2)
        self.assertEqual(merged, 0)


if __name__ == "__main__":
    unittest.main()
