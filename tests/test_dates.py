"""Tests for Asia/Kolkata date parsing, range extraction, and status calculations."""

from datetime import date
import unittest

from collector.date_manager import evaluate_event_dates, extract_date_range, parse_date_string
from collector.models import EventRecord


def _make_event(**kwargs) -> EventRecord:
    defaults = dict(
        event_id="evt-test-1",
        title="National Workshop on AI & Research Methodology",
        source_url="https://www.nitw.ac.in/events/ai-workshop",
        first_discovered="2027-01-01T06:17:00+05:30",
        last_verified="2027-01-01T06:17:00+05:30",
        last_updated="2027-01-01T06:17:00+05:30",
    )
    defaults.update(kwargs)
    return EventRecord(**defaults)


class TestDateManager(unittest.TestCase):
    def test_parse_indian_and_iso_dates(self):
        self.assertEqual(parse_date_string("2027-03-15"), date(2027, 3, 15))
        self.assertEqual(parse_date_string("15/03/2027"), date(2027, 3, 15))
        self.assertEqual(parse_date_string("15th March 2027"), date(2027, 3, 15))
        self.assertIsNone(parse_date_string("Not announced"))

    def test_extract_date_ranges(self):
        self.assertEqual(extract_date_range("Dates: 15-17 March 2027"), ("2027-03-15", "2027-03-17"))
        self.assertEqual(extract_date_range("Scheduled March 20-22, 2027"), ("2027-03-20", "2027-03-22"))
        self.assertEqual(extract_date_range("28 Feb - 2 Mar 2027"), ("2027-02-28", "2027-03-02"))

    def test_upcoming_ongoing_expired_status(self):
        ref = date(2027, 3, 15)
        upcoming = evaluate_event_dates(_make_event(start_date="2027-03-20", end_date="2027-03-22"), reference_date=ref)
        ongoing = evaluate_event_dates(_make_event(start_date="2027-03-14", end_date="2027-03-16"), reference_date=ref)
        expired = evaluate_event_dates(_make_event(start_date="2027-03-10", end_date="2027-03-12"), reference_date=ref)

        self.assertEqual(upcoming.event_status, "Upcoming")
        self.assertEqual(ongoing.event_status, "Ongoing")
        self.assertEqual(expired.event_status, "Expired")

    def test_deadline_approaching_and_registration_closed(self):
        ref = date(2027, 3, 10)
        approaching = evaluate_event_dates(
            _make_event(start_date="2027-03-25", end_date="2027-03-27", registration_deadline="2027-03-14"),
            reference_date=ref,
            approaching_days=7,
        )
        self.assertEqual(approaching.registration_status, "Deadline approaching")
        self.assertTrue(approaching.deadline_approaching)

        closed = evaluate_event_dates(
            _make_event(start_date="2027-03-25", end_date="2027-03-27", registration_deadline="2027-03-05"),
            reference_date=ref,
        )
        self.assertEqual(closed.registration_status, "Registration closed")
        self.assertEqual(closed.event_status, "Upcoming")


if __name__ == "__main__":
    unittest.main()
