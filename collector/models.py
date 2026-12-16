"""Data models for PhD Scholar Workshop & Conference Guide."""

from __future__ import annotations

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ScholarOpportunities(BaseModel):
    """Structured flags identifying high-value benefits for PhD scholars and students."""

    free_registration: bool = False
    travel_grant: bool = False
    accommodation: bool = False
    student_discount: bool = False
    paper_presentation: bool = False
    participation_certificate: bool = False


class EventRecord(BaseModel):
    """Canonical schema for an Indian academic workshop, conference, FDP, or research event."""

    event_id: str
    title: str
    category: str = "Workshop"
    subject: str = "Interdisciplinary Research"
    organizer: str = "Not announced"
    organizer_type: str = "Other"
    host_institution: str = "Not announced"
    city: str = "Not announced"
    state: str = "Not announced"
    venue: str = "Not announced"
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    mode: str = "Offline"  # Offline | Online | Hybrid

    start_date: Optional[str] = None  # YYYY-MM-DD (Asia/Kolkata)
    end_date: Optional[str] = None  # YYYY-MM-DD (Asia/Kolkata)
    end_date_inferred: bool = False
    date_uncertain: bool = False
    registration_deadline: Optional[str] = None  # YYYY-MM-DD
    abstract_deadline: Optional[str] = None  # YYYY-MM-DD
    paper_submission_deadline: Optional[str] = None  # YYYY-MM-DD

    registration_fee: str = "Not announced"
    is_free: Optional[bool] = None
    eligibility: str = "Not announced"
    target_audience: List[str] = Field(default_factory=list)
    main_topics: List[str] = Field(default_factory=list)
    resource_persons: List[str] = Field(default_factory=list)
    contact_info: str = "Not announced"
    brochure_url: Optional[str] = None
    registration_url: Optional[str] = None
    event_website: Optional[str] = None
    source_url: str
    source_id: str = "discovered"
    additional_sources: List[str] = Field(default_factory=list)
    official_priority: int = 5

    first_discovered: str  # ISO 8601 IST
    last_verified: str  # ISO 8601 IST
    last_updated: str  # ISO 8601 IST
    verification_status: str = "Needs Review"  # Verified | Needs Review
    event_status: str = "Upcoming"  # Upcoming | Ongoing | Expired
    registration_status: str = "Not announced"  # Registration open | Registration closed | Deadline approaching | Not announced
    paper_submission_status: str = "Not announced"  # Paper submission open | Paper submission closed | Deadline approaching | Not announced
    deadline_approaching: bool = False
    is_new: bool = False
    is_updated: bool = False
    scholar_opportunities: ScholarOpportunities = Field(default_factory=ScholarOpportunities)

    def to_dict(self) -> Dict[str, Any]:
        if hasattr(self, "model_dump"):
            return self.model_dump()
        return self.dict()


class AnnouncementChange(BaseModel):
    """Describes a single meaningful field change on an existing event."""

    field: str
    label: str
    old_value: Optional[str] = None
    new_value: Optional[str] = None


class AnnouncementRecord(BaseModel):
    """Represents a NEW event discovery or meaningful UPDATED change."""

    announcement_id: str
    event_id: str
    announcement_type: str  # NEW | UPDATED
    event_title: str
    organizer: str
    category: str
    state: str
    summary: str
    changes: List[AnnouncementChange] = Field(default_factory=list)
    first_discovered: str
    last_updated: str
    source_url: str
    event_website: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        if hasattr(self, "model_dump"):
            return self.model_dump()
        return self.dict()


class SourceConfig(BaseModel):
    """Configuration entry for a monitored academic event source."""

    id: str
    name: str
    url: str
    category: str
    institution_type: str = "Other"
    discovery_method: str = "html"  # html | rss | sitemap | jsonld
    state: str = "All India"
    enabled: bool = True
    official_priority: int = 5


class SourceStatusRecord(BaseModel):
    """Health telemetry for a single registered source."""

    source_id: str
    name: str
    url: str
    category: str
    last_checked_ist: Optional[str] = None
    last_successful_extraction_ist: Optional[str] = None
    events_collected_last_run: int = 0
    total_checks: int = 0
    successful_checks: int = 0
    extraction_success_rate: float = 0.0
    availability: str = "Unknown"  # Active | Temporarily Unavailable | Disabled | Unknown
    consecutive_failures: int = 0
    last_error: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        if hasattr(self, "model_dump"):
            return self.model_dump()
        return self.dict()
