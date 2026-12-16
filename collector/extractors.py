"""Multi-format academic event extractors: JSON-LD, RSS/Atom, and HTML pages."""

from __future__ import annotations

import json
import re
import xml.etree.ElementTree as ET
from typing import Any, Dict, List, Optional
from urllib.parse import urljoin

from bs4 import BeautifulSoup

from collector.date_manager import extract_date_range, format_ist_iso, parse_date_string
from collector.deduplicator import generate_event_id
from collector.models import EventRecord, ScholarOpportunities, SourceConfig
from collector.validator import is_safe_http_url, normalize_category, normalize_domain, sanitize_text

try:
    import feedparser as _feedparser
except ImportError:
    _feedparser = None

EVENT_SIGNAL_KEYWORDS = (
    "conference",
    "workshop",
    "fdp",
    "faculty development",
    "sttp",
    "short term training",
    "short-term training",
    "seminar",
    "symposium",
    "colloquium",
    "training programme",
    "training program",
    "call for papers",
    "research methodology",
    "doctoral",
    "phd",
    "bootcamp",
    "hands-on",
    "summer school",
    "winter school",
)

FEE_PATTERN = re.compile(
    r"(?:registration\s*fee|fee|charges)\s*[:\-]?\s*((?:rs\.?|inr|₹|\$|usd)\s*[\d,]+(?:\s*(?:-|to)\s*(?:rs\.?|inr|₹|\$|usd)?\s*[\d,]+)?|free(?:\s+of\s+cost)?|nil|no\s+registration\s+fee)",
    re.IGNORECASE,
)
REG_DEADLINE_PATTERN = re.compile(
    r"(?:last\s+date\s+(?:of|for)\s+registration|registration\s+deadline|register\s+by|registration\s+closes)\s*[:\-]?\s*([A-Za-z0-9,\-\/\s]{6,32})",
    re.IGNORECASE,
)
PAPER_DEADLINE_PATTERN = re.compile(
    r"(?:paper\s+submission\s+deadline|full\s+paper\s+submission|manuscript\s+submission|call\s+for\s+papers\s+deadline)\s*[:\-]?\s*([A-Za-z0-9,\-\/\s]{6,32})",
    re.IGNORECASE,
)
ABSTRACT_DEADLINE_PATTERN = re.compile(
    r"(?:abstract\s+submission\s+deadline|last\s+date\s+for\s+abstract)\s*[:\-]?\s*([A-Za-z0-9,\-\/\s]{6,32})",
    re.IGNORECASE,
)
EMAIL_PATTERN = re.compile(r"[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}")


def detect_scholar_opportunities(text: str, is_free: Optional[bool] = None) -> ScholarOpportunities:
    """Extract high-value opportunities for PhD scholars and students strictly from stated text."""
    low = text.lower()
    free_reg = bool(is_free) or any(
        phrase in low for phrase in ("no registration fee", "free registration", "registration is free", "fee: free", "fee: nil", "free of cost")
    )
    return ScholarOpportunities(
        free_registration=free_reg,
        travel_grant=any(k in low for k in ("travel grant", "ta/da", "travel support", "travel allowance")),
        accommodation=any(k in low for k in ("accommodation provided", "free accommodation", "hostel accommodation", "lodging provided")),
        student_discount=any(k in low for k in ("student discount", "concessional fee", "reduced fee for students", "phd scholar fee")),
        paper_presentation=any(k in low for k in ("call for papers", "paper presentation", "oral presentation", "poster presentation")),
        participation_certificate=any(k in low for k in ("e-certificate", "certificate of participation", "participation certificate")),
    )


def detect_fee_and_free(text: str) -> tuple[str, Optional[bool]]:
    """Extract fee text and boolean is_free without inventing amounts."""
    low = text.lower()
    if any(p in low for p in ("no registration fee", "free registration", "registration is free", "free of cost", "fee: nil")):
        return "Free", True
    m = FEE_PATTERN.search(text)
    if m:
        val = sanitize_text(m.group(1), 80)
        if any(w in val.lower() for w in ("free", "nil", "no registration")):
            return "Free", True
        return val, False
    return "Not announced", None


def detect_mode(text: str) -> str:
    low = text.lower()
    if "hybrid" in low or ("online" in low and ("offline" in low or "in-person" in low or "campus" in low)):
        return "Hybrid"
    if any(k in low for k in ("online mode", "virtual conference", "virtual workshop", "webinar", "zoom", "google meet", "ms teams", "online")):
        return "Online"
    return "Offline"


def detect_target_audience(text: str) -> List[str]:
    low = text.lower()
    audience: List[str] = []
    mapping = [
        ("PhD Scholars", ("phd", "ph.d", "doctoral", "research scholar")),
        ("Faculty", ("faculty", "professor", "assistant professor", "teachers")),
        ("PG Students", ("pg students", "postgraduate", "m.tech", "m.sc", "m.e.", "masters")),
        ("UG Students", ("ug students", "undergraduate", "b.tech", "b.e.", "b.sc")),
        ("Industry Professionals", ("industry", "professionals", "practitioners", "engineers")),
    ]
    for label, cues in mapping:
        if any(c in low for c in cues):
            audience.append(label)
    return audience


def is_academic_event_text(text: str) -> bool:
    low = text.lower()
    return any(kw in low for kw in EVENT_SIGNAL_KEYWORDS)


def extract_jsonld_events(html_content: str, page_url: str, source: SourceConfig) -> List[EventRecord]:
    """Extract schema.org/Event entries embedded as JSON-LD scripts."""
    soup = BeautifulSoup(html_content, "html.parser")
    results: List[EventRecord] = []
    now_iso = format_ist_iso()

    for script in soup.find_all("script", attrs={"type": "application/ld+json"}):
        raw = script.string or script.get_text() or ""
        if not raw.strip():
            continue
        try:
            payload = json.loads(raw)
        except json.JSONDecodeError:
            continue

        items: List[Dict[str, Any]] = []
        if isinstance(payload, list):
            items.extend(x for x in payload if isinstance(x, dict))
        elif isinstance(payload, dict):
            if "@graph" in payload and isinstance(payload["@graph"], list):
                items.extend(x for x in payload["@graph"] if isinstance(x, dict))
            else:
                items.append(payload)

        for item in items:
            raw_type = item.get("@type", "")
            types = raw_type if isinstance(raw_type, list) else [raw_type]
            if not any("event" in str(t).lower() for t in types):
                continue

            title = sanitize_text(item.get("name"), 260)
            if not title:
                continue
            desc = sanitize_text(item.get("description"), 600)
            combined = f"{title} {desc}"

            start_d = parse_date_string(str(item.get("startDate") or ""))
            end_d = parse_date_string(str(item.get("endDate") or ""))

            # Location
            location = item.get("location") or {}
            venue = "Not announced"
            city = "Not announced"
            state = source.state if source.state != "All India" else "Not announced"
            mode = "Offline"
            attendance = str(item.get("eventAttendanceMode") or "").lower()
            if "mixed" in attendance or "hybrid" in attendance:
                mode = "Hybrid"
            elif "online" in attendance:
                mode = "Online"

            if isinstance(location, dict):
                if str(location.get("@type", "")).lower() == "virtuallocation":
                    mode = "Online"
                venue = sanitize_text(location.get("name"), 200) or venue
                addr = location.get("address")
                if isinstance(addr, dict):
                    city = sanitize_text(addr.get("addressLocality"), 80) or city
                    state = sanitize_text(addr.get("addressRegion"), 80) or state
                    street = sanitize_text(addr.get("streetAddress"), 160)
                    if street and venue == "Not announced":
                        venue = street
                elif isinstance(addr, str):
                    venue = sanitize_text(addr, 200)

            org_obj = item.get("organizer")
            organizer = source.name
            if isinstance(org_obj, dict) and org_obj.get("name"):
                organizer = sanitize_text(org_obj.get("name"), 180)
            elif isinstance(org_obj, str) and org_obj.strip():
                organizer = sanitize_text(org_obj, 180)

            offers = item.get("offers")
            fee_str, is_free = detect_fee_and_free(combined)
            reg_url = None
            if isinstance(offers, dict):
                price = offers.get("price")
                currency = offers.get("priceCurrency", "INR")
                if price is not None and str(price).strip() != "":
                    if str(price).strip() in {"0", "0.0", "0.00"}:
                        fee_str, is_free = "Free", True
                    else:
                        fee_str, is_free = f"{currency} {price}", False
                if offers.get("url"):
                    reg_url = urljoin(page_url, str(offers["url"]))

            event_url = urljoin(page_url, str(item["url"])) if item.get("url") else page_url
            start_iso = start_d.isoformat() if start_d else None
            end_iso = end_d.isoformat() if end_d else None

            event_id = generate_event_id(title, organizer, start_iso, city)
            results.append(
                EventRecord(
                    event_id=event_id,
                    title=title,
                    category=normalize_category("", title),
                    subject=normalize_domain("", combined),
                    organizer=organizer,
                    organizer_type=source.institution_type,
                    host_institution=organizer,
                    city=city,
                    state=state,
                    venue=venue,
                    mode=mode,
                    start_date=start_iso,
                    end_date=end_iso,
                    registration_fee=fee_str,
                    is_free=is_free,
                    target_audience=detect_target_audience(combined),
                    registration_url=reg_url if is_safe_http_url(reg_url) else None,
                    event_website=event_url if is_safe_http_url(event_url) else page_url,
                    source_url=page_url,
                    source_id=source.id,
                    official_priority=source.official_priority,
                    first_discovered=now_iso,
                    last_verified=now_iso,
                    last_updated=now_iso,
                    scholar_opportunities=detect_scholar_opportunities(combined, is_free),
                )
            )
    return results


def extract_rss_atom_events(feed_xml: str, feed_url: str, source: SourceConfig) -> List[EventRecord]:
    """Extract academic event announcements from RSS 2.0 or Atom feeds."""
    entries: List[Dict[str, str]] = []
    if _feedparser is not None:
        parsed = _feedparser.parse(feed_xml)
        for entry in parsed.entries:
            entries.append(
                {
                    "title": str(entry.get("title", "")),
                    "link": str(entry.get("link", "")),
                    "summary": str(entry.get("summary", "") or entry.get("description", "")),
                }
            )
    else:
        try:
            root = ET.fromstring(feed_xml)
        except ET.ParseError:
            return []
        for item in root.findall(".//item"):
            entries.append(
                {
                    "title": item.findtext("title") or "",
                    "link": item.findtext("link") or "",
                    "summary": item.findtext("description") or "",
                }
            )
        ns = {"atom": "http://www.w3.org/2005/Atom"}
        for entry in root.findall(".//atom:entry", ns):
            link_el = entry.find("atom:link", ns)
            href = link_el.attrib.get("href", "") if link_el is not None else ""
            entries.append(
                {
                    "title": entry.findtext("atom:title", default="", namespaces=ns),
                    "link": href,
                    "summary": entry.findtext("atom:summary", default="", namespaces=ns)
                    or entry.findtext("atom:content", default="", namespaces=ns),
                }
            )

    now_iso = format_ist_iso()
    results: List[EventRecord] = []
    for ent in entries:
        title = sanitize_text(ent["title"], 260)
        summary = sanitize_text(ent["summary"], 600)
        combined = f"{title} {summary}"
        if not title or not is_academic_event_text(combined):
            continue

        start_iso, end_iso = extract_date_range(combined)
        fee_str, is_free = detect_fee_and_free(combined)
        link = urljoin(feed_url, ent["link"]) if ent["link"] else feed_url
        state = source.state if source.state != "All India" else "Not announced"
        event_id = generate_event_id(title, source.name, start_iso, "")

        results.append(
            EventRecord(
                event_id=event_id,
                title=title,
                category=normalize_category("", title),
                subject=normalize_domain("", combined),
                organizer=source.name,
                organizer_type=source.institution_type,
                host_institution=source.name,
                state=state,
                mode=detect_mode(combined),
                start_date=start_iso,
                end_date=end_iso,
                registration_fee=fee_str,
                is_free=is_free,
                target_audience=detect_target_audience(combined),
                event_website=link if is_safe_http_url(link) else feed_url,
                source_url=feed_url,
                source_id=source.id,
                official_priority=source.official_priority,
                first_discovered=now_iso,
                last_verified=now_iso,
                last_updated=now_iso,
                scholar_opportunities=detect_scholar_opportunities(combined, is_free),
            )
        )
    return results


def extract_html_events(html_content: str, page_url: str, source: SourceConfig) -> List[EventRecord]:
    """Extract academic events from HTML calendars, tables, cards, and announcement lists."""
    # First prioritize structured JSON-LD on the page
    jsonld_events = extract_jsonld_events(html_content, page_url, source)
    if jsonld_events:
        return jsonld_events

    soup = BeautifulSoup(html_content, "html.parser")
    for noise in soup(["script", "style", "nav", "footer", "header", "noscript"]):
        noise.decompose()

    now_iso = format_ist_iso()
    results: List[EventRecord] = []
    seen_titles: set[str] = set()

    # Candidate containers: table rows, articles, list items, event cards
    containers = soup.select("article, tr, li, .event, .event-card, .event-item, .views-row, .card")
    for block in containers:
        block_text = sanitize_text(block.get_text(" ", strip=True), 800)
        if len(block_text) < 20 or not is_academic_event_text(block_text):
            continue

        # Identify best title element
        title_el = block.find(["h1", "h2", "h3", "h4", "a", "strong"])
        title = sanitize_text(title_el.get_text(" ", strip=True) if title_el else block_text[:140], 260)
        if len(title) < 10 or title.lower() in seen_titles:
            continue
        if not is_academic_event_text(title) and len(block_text) > 400:
            continue
        seen_titles.add(title.lower())

        # Extract links (event page, registration link, brochure PDF)
        event_website = page_url
        registration_url = None
        brochure_url = None

        for a in block.find_all("a", href=True):
            href = urljoin(page_url, a["href"].strip())
            if not is_safe_http_url(href):
                continue
            anchor_text = a.get_text(" ", strip=True).lower()
            if ".pdf" in href.lower() or "brochure" in anchor_text or "flyer" in anchor_text or "circular" in anchor_text:
                brochure_url = brochure_url or href
            elif any(k in anchor_text for k in ("register", "registration", "apply", "enroll")):
                registration_url = registration_url or href
            elif event_website == page_url:
                event_website = href

        start_iso, end_iso = extract_date_range(block_text)
        reg_m = REG_DEADLINE_PATTERN.search(block_text)
        reg_deadline = parse_date_string(reg_m.group(1)).isoformat() if reg_m and parse_date_string(reg_m.group(1)) else None

        paper_m = PAPER_DEADLINE_PATTERN.search(block_text)
        paper_deadline = parse_date_string(paper_m.group(1)).isoformat() if paper_m and parse_date_string(paper_m.group(1)) else None

        abs_m = ABSTRACT_DEADLINE_PATTERN.search(block_text)
        abs_deadline = parse_date_string(abs_m.group(1)).isoformat() if abs_m and parse_date_string(abs_m.group(1)) else None

        fee_str, is_free = detect_fee_and_free(block_text)
        email_m = EMAIL_PATTERN.search(block_text)
        contact_info = email_m.group(0) if email_m else "Not announced"
        state = source.state if source.state != "All India" else "Not announced"

        event_id = generate_event_id(title, source.name, start_iso, "")
        results.append(
            EventRecord(
                event_id=event_id,
                title=title,
                category=normalize_category("", title),
                subject=normalize_domain("", block_text),
                organizer=source.name,
                organizer_type=source.institution_type,
                host_institution=source.name,
                state=state,
                mode=detect_mode(block_text),
                start_date=start_iso,
                end_date=end_iso,
                registration_deadline=reg_deadline,
                abstract_deadline=abs_deadline,
                paper_submission_deadline=paper_deadline,
                registration_fee=fee_str,
                is_free=is_free,
                target_audience=detect_target_audience(block_text),
                contact_info=contact_info,
                brochure_url=brochure_url,
                registration_url=registration_url,
                event_website=event_website,
                source_url=page_url,
                source_id=source.id,
                official_priority=source.official_priority,
                first_discovered=now_iso,
                last_verified=now_iso,
                last_updated=now_iso,
                scholar_opportunities=detect_scholar_opportunities(block_text, is_free),
            )
        )
    return results
