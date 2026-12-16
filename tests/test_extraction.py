"""Tests for JSON-LD, RSS/Atom, and HTML event extraction."""

import unittest

from collector.extractors import extract_html_events, extract_jsonld_events, extract_rss_atom_events
from collector.models import SourceConfig


SOURCE = SourceConfig(
    id="iisc-events",
    name="Indian Institute of Science (IISc) Bengaluru",
    url="https://iisc.ac.in/events/",
    category="Technical Institution",
    institution_type="Research Institute",
    discovery_method="html",
    state="Karnataka",
    official_priority=10,
)


class TestExtractors(unittest.TestCase):
    def test_jsonld_extraction(self):
        html = """
        <html><head>
        <script type="application/ld+json">
        {
          "@context": "https://schema.org",
          "@type": "Event",
          "name": "International Symposium on Quantum Computing",
          "startDate": "2027-07-10",
          "endDate": "2027-07-12",
          "description": "Call for papers open. Free registration and travel grant available for PhD scholars.",
          "location": {
            "@type": "Place",
            "name": "J. N. Tata Auditorium",
            "address": {"@type": "PostalAddress", "addressLocality": "Bengaluru", "addressRegion": "Karnataka"}
          },
          "offers": {"@type": "Offer", "price": "0", "priceCurrency": "INR", "url": "https://iisc.ac.in/register-qc"}
        }
        </script>
        </head><body></body></html>
        """
        events = extract_jsonld_events(html, "https://iisc.ac.in/events/", SOURCE)
        self.assertEqual(len(events), 1)
        ev = events[0]
        self.assertEqual(ev.title, "International Symposium on Quantum Computing")
        self.assertEqual(ev.start_date, "2027-07-10")
        self.assertEqual(ev.end_date, "2027-07-12")
        self.assertTrue(ev.is_free)
        self.assertTrue(ev.scholar_opportunities.free_registration)
        self.assertTrue(ev.scholar_opportunities.travel_grant)
        self.assertTrue(ev.scholar_opportunities.paper_presentation)

    def test_rss_extraction(self):
        rss = """<?xml version="1.0" encoding="UTF-8"?>
        <rss version="2.0"><channel><title>Academic Feeds</title>
        <item>
          <title>National Workshop on Research Methodology and Patent Filing</title>
          <link>https://iisc.ac.in/events/rm-patent-2027</link>
          <description>Dates: 12-14 August 2027. Online mode. Participation certificate provided. No registration fee.</description>
        </item>
        </channel></rss>
        """
        events = extract_rss_atom_events(rss, "https://iisc.ac.in/events/feed.xml", SOURCE)
        self.assertEqual(len(events), 1)
        self.assertEqual(events[0].start_date, "2027-08-12")
        self.assertEqual(events[0].end_date, "2027-08-14")
        self.assertEqual(events[0].mode, "Online")
        self.assertTrue(events[0].scholar_opportunities.participation_certificate)

    def test_html_card_extraction_with_brochure_and_deadlines(self):
        html = """
        <html><body>
          <article class="event-card">
            <h3>Five-Day STTP on Embedded IoT and Robotics</h3>
            <p>Dates: 10-14 September 2027 | Last date for registration: 01 September 2027 | Fee: INR 1500</p>
            <p>Contact: sttp.iot@iisc.ac.in | Eligibility: PhD scholars, PG students and faculty.</p>
            <a href="/brochures/sttp-iot-2027.pdf">Download Brochure</a>
            <a href="https://iisc.ac.in/sttp-register">Register Now</a>
          </article>
        </body></html>
        """
        events = extract_html_events(html, "https://iisc.ac.in/events/", SOURCE)
        self.assertEqual(len(events), 1)
        ev = events[0]
        self.assertEqual(ev.category, "STTP")
        self.assertEqual(ev.registration_deadline, "2027-09-01")
        self.assertEqual(ev.brochure_url, "https://iisc.ac.in/brochures/sttp-iot-2027.pdf")
        self.assertEqual(ev.registration_url, "https://iisc.ac.in/sttp-register")
        self.assertEqual(ev.contact_info, "sttp.iot@iisc.ac.in")


if __name__ == "__main__":
    unittest.main()
