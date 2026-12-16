"""Tests for validation, HTML sanitization, URL safety, and India state normalization."""

import unittest

from collector.models import EventRecord
from collector.validator import is_safe_http_url, sanitize_text, validate_event


class TestValidation(unittest.TestCase):
    def test_html_and_script_sanitization(self):
        dirty = '<h3>AI Workshop</h3><script>alert("xss")</script><p>Free &amp; Open</p>'
        self.assertEqual(sanitize_text(dirty), "AI Workshop Free & Open")

    def test_url_safety_blocks_unsafe_schemes_and_private_ips(self):
        self.assertTrue(is_safe_http_url("https://www.iitb.ac.in/en/events"))
        self.assertFalse(is_safe_http_url("javascript:alert(1)"))
        self.assertFalse(is_safe_http_url("http://127.0.0.1/admin"))
        self.assertFalse(is_safe_http_url("file:///etc/passwd"))

    def test_rejects_malformed_record_and_normalizes_state(self):
        bad = EventRecord(
            event_id="evt-bad",
            title="Home",
            source_url="javascript:void(0)",
            first_discovered="2027-01-01T06:17:00+05:30",
            last_verified="2027-01-01T06:17:00+05:30",
            last_updated="2027-01-01T06:17:00+05:30",
        )
        ok, reasons, _ = validate_event(bad)
        self.assertFalse(ok)
        self.assertGreaterEqual(len(reasons), 2)

        good = EventRecord(
            event_id="evt-good",
            title="Five-Day FDP on Deep Learning & Embedded IoT",
            organizer="NIT Warangal",
            city="Hanamkonda",
            state="Not announced",
            mode="Offline",
            start_date="2027-05-10",
            source_url="https://www.nitw.ac.in/events/fdp-dl",
            event_website="https://www.nitw.ac.in/events/fdp-dl",
            first_discovered="2027-01-01T06:17:00+05:30",
            last_verified="2027-01-01T06:17:00+05:30",
            last_updated="2027-01-01T06:17:00+05:30",
        )
        ok, reasons, cleaned = validate_event(good)
        self.assertTrue(ok, reasons)
        self.assertEqual(cleaned.state, "Telangana")
        self.assertEqual(cleaned.category, "FDP")
        self.assertIsNotNone(cleaned.latitude)
        self.assertEqual(cleaned.verification_status, "Verified")

    def test_online_event_does_not_invent_coordinates(self):
        online_ev = EventRecord(
            event_id="evt-online",
            title="Online Workshop on Scientific Writing & LaTeX",
            organizer="INFLIBNET Centre",
            mode="Online",
            start_date="2027-05-15",
            source_url="https://www.inflibnet.ac.in/training/",
            first_discovered="2027-01-01T06:17:00+05:30",
            last_verified="2027-01-01T06:17:00+05:30",
            last_updated="2027-01-01T06:17:00+05:30",
        )
        ok, _, cleaned = validate_event(online_ev)
        self.assertTrue(ok)
        self.assertEqual(cleaned.mode, "Online")
        self.assertIsNone(cleaned.latitude)
        self.assertIsNone(cleaned.longitude)


if __name__ == "__main__":
    unittest.main()
