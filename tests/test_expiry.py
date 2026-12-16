"""Tests for automatic expiry rules, one-day inferred end dates, and uncertain date protection."""

from datetime import date
import unittest

from collector.date_manager import evaluate_event_dates, partition_expired_events
from collector.models import EventRecord


def _ev(eid: str, **kwargs) -> EventRecord:
    defaults = dict(
        event_id=eid,
        title=f"Academic Event {eid}",
        source_url="https://www.iitm.ac.in/happenings/events",
        first_discovered="2027-01-01T06:17:00+05:30",
        last_verified="2027-01-01T06:17:00+05:30",
        last_updated="2027-01-01T06:17:00+05:30",
    )
    defaults.update(kwargs)
    return EventRecord(**defaults)


class TestExpiryRules(unittest.TestCase):
    def test_expired_event_is_removed_from_active(self):
        ref = date(2027, 4, 10)
        events = [
            _ev("past", start_date="2027-04-01", end_date="2027-04-03"),
            _ev("future", start_date="2027-04-15", end_date="2027-04-17"),
        ]
        active, expired = partition_expired_events(events, reference_date=ref)
        self.assertEqual([e.event_id for e in active], ["future"])
        self.assertEqual([e.event_id for e in expired], ["past"])

    def test_closed_registration_or_paper_deadline_does_not_remove_upcoming_event(self):
        ref = date(2027, 4, 10)
        ev = _ev(
            "reg-closed-still-upcoming",
            start_date="2027-04-20",
            end_date="2027-04-22",
            registration_deadline="2027-04-05",
            paper_submission_deadline="2027-03-25",
        )
        active, expired = partition_expired_events([ev], reference_date=ref)
        self.assertEqual(len(active), 1)
        self.assertEqual(len(expired), 0)
        self.assertEqual(active[0].event_status, "Upcoming")
        self.assertEqual(active[0].registration_status, "Registration closed")
        self.assertEqual(active[0].paper_submission_status, "Paper submission closed")

    def test_one_day_event_infers_end_date(self):
        ref = date(2027, 4, 10)
        ev = _ev("one-day", start_date="2027-04-10", end_date=None)
        evaluated = evaluate_event_dates(ev, reference_date=ref)
        self.assertEqual(evaluated.end_date, "2027-04-10")
        self.assertTrue(evaluated.end_date_inferred)
        self.assertEqual(evaluated.event_status, "Ongoing")

        # Day after: now expired
        active, expired = partition_expired_events([ev], reference_date=date(2027, 4, 11))
        self.assertEqual(len(active), 0)
        self.assertEqual(len(expired), 1)

    def test_uncertain_dates_are_not_deleted(self):
        ref = date(2027, 4, 10)
        ev = _ev("undated", start_date=None, end_date=None)
        active, expired = partition_expired_events([ev], reference_date=ref)
        self.assertEqual(len(active), 1)
        self.assertEqual(len(expired), 0)
        self.assertTrue(active[0].date_uncertain)


if __name__ == "__main__":
    unittest.main()
