"""Validation, HTML sanitization, URL safety, and India geographic normalization."""

from __future__ import annotations

import html
import ipaddress
import json
import re
from pathlib import Path
from typing import Dict, List, Optional, Tuple
from urllib.parse import urlparse

from bs4 import BeautifulSoup

from collector.models import EventRecord

CONFIG_DIR = Path(__file__).resolve().parent.parent / "config"

BLOCKED_SCHEMES = {"javascript", "data", "vbscript", "file", "ftp"}
GENERIC_BLOCKLIST_TITLES = {
    "home",
    "events",
    "upcoming events",
    "read more",
    "click here",
    "notices",
    "announcements",
    "archive",
    "login",
    "register",
}


def load_states_index() -> Tuple[Dict[str, dict], Dict[str, str]]:
    """Load all 28 Indian states + 8 UTs and map lowercase aliases/cities to canonical state names."""
    states_path = CONFIG_DIR / "states.json"
    with states_path.open("r", encoding="utf-8") as fh:
        payload = json.load(fh)

    state_meta: Dict[str, dict] = {}
    city_to_state: Dict[str, str] = {}

    for region in payload.get("regions", []):
        name = region["name"]
        state_meta[name.lower()] = region
        state_meta[region["code"].lower()] = region
        for city in region.get("cities", []):
            city_to_state[city.lower()] = name

    # Common spelling variants across Indian institutions
    aliases = {
        "bangalore": "Karnataka",
        "bengaluru": "Karnataka",
        "bombay": "Maharashtra",
        "madras": "Tamil Nadu",
        "calcutta": "West Bengal",
        "trivandrum": "Kerala",
        "cochin": "Kerala",
        "allahabad": "Uttar Pradesh",
        "new delhi": "Delhi",
        "ncr": "Delhi",
        "pondicherry": "Puducherry",
        "orissa": "Odisha",
        "uttaranchal": "Uttarakhand",
        "warangal": "Telangana",
        "hanamkonda": "Telangana",
        "trichy": "Tamil Nadu",
    }
    city_to_state.update(aliases)
    return state_meta, city_to_state


STATE_META, CITY_TO_STATE = load_states_index()


def sanitize_text(raw: Optional[str], max_length: int = 500) -> str:
    """Strip HTML tags/scripts, unescape entities, collapse whitespace, and cap length."""
    if not raw:
        return ""
    soup = BeautifulSoup(str(raw), "html.parser")
    for tag in soup(["script", "style", "iframe", "object", "embed", "noscript"]):
        tag.decompose()
    text = soup.get_text(" ", strip=True)
    text = html.unescape(text)
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) > max_length:
        text = text[: max_length - 1].rstrip() + "…"
    return text


def is_safe_http_url(url: Optional[str]) -> bool:
    """Validate that a URL is an external http/https URL (not javascript:, file:, localhost, or private IP)."""
    if not url or not isinstance(url, str):
        return False
    cleaned = url.strip()
    if not cleaned or len(cleaned) > 2048:
        return False
    try:
        parsed = urlparse(cleaned)
    except ValueError:
        return False

    scheme = (parsed.scheme or "").lower()
    if scheme not in {"http", "https"} or scheme in BLOCKED_SCHEMES:
        return False
    hostname = (parsed.hostname or "").lower()
    if not hostname or "." not in hostname or hostname in {"localhost", "127.0.0.1", "0.0.0.0"}:
        return False
    try:
        ip_obj = ipaddress.ip_address(hostname)
        if ip_obj.is_private or ip_obj.is_loopback or ip_obj.is_link_local or ip_obj.is_reserved:
            return False
    except ValueError:
        pass
    return True


def normalize_state_and_city(
    state: Optional[str],
    city: Optional[str],
    text_hint: str = "",
) -> Tuple[str, str, Optional[float], Optional[float]]:
    """Resolve canonical Indian state/UT name, city, and state centroid coordinates."""
    clean_state = sanitize_text(state, 80)
    clean_city = sanitize_text(city, 80)

    resolved_region = None
    if clean_state and clean_state.lower() in STATE_META:
        resolved_region = STATE_META[clean_state.lower()]

    if not resolved_region and clean_city and clean_city.lower() in CITY_TO_STATE:
        canonical = CITY_TO_STATE[clean_city.lower()]
        resolved_region = STATE_META.get(canonical.lower())

    if not resolved_region and text_hint:
        low_hint = text_hint.lower()
        for city_key, canonical in CITY_TO_STATE.items():
            if re.search(rf"\b{re.escape(city_key)}\b", low_hint):
                resolved_region = STATE_META.get(canonical.lower())
                if not clean_city or clean_city.lower() == "not announced":
                    clean_city = city_key.title()
                break
        if not resolved_region:
            for state_key, meta in STATE_META.items():
                if len(state_key) > 3 and re.search(rf"\b{re.escape(state_key)}\b", low_hint):
                    resolved_region = meta
                    break

    if resolved_region:
        return (
            resolved_region["name"],
            clean_city if clean_city else "Not announced",
            resolved_region["lat"],
            resolved_region["lng"],
        )

    return (
        clean_state if clean_state else "Not announced",
        clean_city if clean_city else "Not announced",
        None,
        None,
    )


def normalize_category(raw_category: Optional[str], title: str = "") -> str:
    """Map raw category strings or title cues to canonical academic event categories."""
    combined = f"{raw_category or ''} {title}".lower()
    if "faculty development" in combined or re.search(r"\bfdp\b", combined):
        return "FDP"
    if "short term training" in combined or "short-term training" in combined or re.search(r"\bsttp\b", combined):
        return "STTP"
    if "international conference" in combined:
        return "International Conference"
    if "national conference" in combined:
        return "National Conference"
    if "conference" in combined or re.search(r"\bic[a-z]{2,8}\b", combined):
        return "Conference"
    if "international workshop" in combined:
        return "International Workshop"
    if "national workshop" in combined:
        return "National Workshop"
    if "symposium" in combined:
        return "Symposium"
    if "seminar" in combined or "webinar" in combined or "colloquium" in combined:
        return "Seminar"
    if "research programme" in combined or "research program" in combined or "doctoral" in combined:
        return "Research Programme"
    if "training" in combined or "bootcamp" in combined or "hands-on" in combined:
        return "Training Programme"
    return "Workshop"


def normalize_domain(raw_domain: Optional[str], text: str = "") -> str:
    """Infer research domain from raw text without inventing unsupported specifics."""
    combined = f"{raw_domain or ''} {text}".lower()
    domain_rules = [
        ("Artificial Intelligence", ["artificial intelligence", "generative ai", "llm", "deep learning", "nlp"]),
        ("Machine Learning", ["machine learning", "neural network", "reinforcement learning"]),
        ("Data Science", ["data science", "big data", "analytics", "data mining"]),
        ("Robotics", ["robotics", "autonomous systems", "mechatronics", "drone"]),
        ("Internet of Things", ["internet of things", "iot", "embedded systems", "vlsi", "fpga"]),
        ("Electronics and Communication", ["electronics", "communication engineering", "ece", "signal processing", "rf", "antenna", "5g", "6g"]),
        ("Electrical Engineering", ["electrical engineering", "power systems", "smart grid", "renewable energy", "electric vehicle"]),
        ("Computer Science", ["computer science", "cse", "cybersecurity", "cloud computing", "blockchain", "software engineering", "algorithms"]),
        ("Biomedical Engineering", ["biomedical", "medical imaging", "healthcare engineering", "bioinformatics"]),
        ("Biotechnology", ["biotechnology", "genomics", "microbiology", "life sciences"]),
        ("Physics", ["physics", "quantum", "photonics", "nanotechnology", "materials science"]),
        ("Chemistry", ["chemistry", "chemical engineering", "catalysis", "polymer"]),
        ("Mathematics", ["mathematics", "statistics", "optimization", "applied math"]),
        ("Civil Engineering", ["civil engineering", "structural", "geotechnical", "environmental engineering"]),
        ("Mechanical Engineering", ["mechanical engineering", "thermal", "manufacturing", "cad", "aerospace"]),
        ("Patent & IPR", ["patent", "intellectual property", "ipr", "copyright"]),
        ("Research Methodology & Publication", ["research methodology", "scientific writing", "journal publication", "thesis", "latex", "proposal writing"]),
        ("Management", ["management", "business", "finance", "economics", "entrepreneurship"]),
        ("Social Sciences", ["social science", "humanities", "education", "law", "public policy"]),
    ]
    for canonical, keywords in domain_rules:
        if any(kw in combined for kw in keywords):
            return canonical
    return "Interdisciplinary Research"


def validate_event(event: EventRecord) -> Tuple[bool, List[str], EventRecord]:
    """Validate and sanitize an EventRecord. Returns (is_valid, reasons, cleaned_event)."""
    errors: List[str] = []

    event.title = sanitize_text(event.title, 260)
    if len(event.title) < 8 or event.title.lower() in GENERIC_BLOCKLIST_TITLES:
        errors.append("Title is too short or generic.")

    if not is_safe_http_url(event.source_url):
        errors.append("Invalid or unsafe source_url.")

    if event.registration_url and not is_safe_http_url(event.registration_url):
        event.registration_url = None
    if event.event_website and not is_safe_http_url(event.event_website):
        event.event_website = None
    if event.brochure_url and not is_safe_http_url(event.brochure_url):
        event.brochure_url = None

    event.organizer = sanitize_text(event.organizer, 180) or "Not announced"
    event.host_institution = sanitize_text(event.host_institution, 180) or event.organizer
    event.venue = sanitize_text(event.venue, 240) or "Not announced"
    event.registration_fee = sanitize_text(event.registration_fee, 140) or "Not announced"
    event.eligibility = sanitize_text(event.eligibility, 200) or "Not announced"
    event.contact_info = sanitize_text(event.contact_info, 180) or "Not announced"
    event.category = normalize_category(event.category, event.title)
    event.subject = normalize_domain(event.subject, f"{event.title} {' '.join(event.main_topics)}")

    # Mode normalization
    mode_low = (event.mode or "").strip().lower()
    if "hybrid" in mode_low or ("online" in mode_low and "offline" in mode_low):
        event.mode = "Hybrid"
    elif "online" in mode_low or "virtual" in mode_low or "webinar" in mode_low:
        event.mode = "Online"
    else:
        event.mode = "Offline"

    # For purely online events, do not invent a physical map coordinate
    if event.mode == "Online":
        event.latitude = None
        event.longitude = None
        if not event.state or event.state == "Not announced":
            event.state = "Online"
        if not event.city or event.city == "Not announced":
            event.city = "Online"
    else:
        state, city, lat, lng = normalize_state_and_city(
            event.state, event.city, f"{event.venue} {event.organizer} {event.title}"
        )
        event.state = state
        event.city = city
        if event.latitude is None and lat is not None:
            event.latitude = lat
            event.longitude = lng

    # Determine verification status
    has_dates = bool(event.start_date)
    has_official_or_link = bool(event.event_website or event.registration_url or event.official_priority >= 8)
    has_location = event.mode == "Online" or event.state != "Not announced"
    if not errors and has_dates and has_official_or_link and has_location:
        event.verification_status = "Verified"
    else:
        event.verification_status = "Needs Review"

    return len(errors) == 0, errors, event
