export interface ScholarOpportunities {
  free_registration: boolean;
  travel_grant: boolean;
  accommodation: boolean;
  student_discount: boolean;
  paper_presentation: boolean;
  participation_certificate: boolean;
}

export interface EventRecord {
  event_id: string;
  title: string;
  category: string;
  subject: string;
  organizer: string;
  organizer_type: string;
  host_institution: string;
  city: string;
  state: string;
  venue: string;
  latitude: number | null;
  longitude: number | null;
  mode: 'Offline' | 'Online' | 'Hybrid' | string;

  start_date: string | null;
  end_date: string | null;
  end_date_inferred: boolean;
  date_uncertain: boolean;
  registration_deadline: string | null;
  abstract_deadline: string | null;
  paper_submission_deadline: string | null;

  registration_fee: string;
  is_free: boolean | null;
  eligibility: string;
  target_audience: string[];
  main_topics: string[];
  resource_persons: string[];
  contact_info: string;
  brochure_url: string | null;
  registration_url: string | null;
  event_website: string | null;
  source_url: string;
  source_id: string;
  additional_sources: string[];
  official_priority: number;

  first_discovered: string;
  last_verified: string;
  last_updated: string;
  verification_status: 'Verified' | 'Needs Review' | string;
  event_status: 'Upcoming' | 'Ongoing' | 'Expired' | string;
  registration_status: string;
  paper_submission_status: string;
  deadline_approaching: boolean;
  is_new: boolean;
  is_updated: boolean;
  scholar_opportunities: ScholarOpportunities;
}

export interface AnnouncementChange {
  field: string;
  label: string;
  old_value: string | null;
  new_value: string | null;
}

export interface AnnouncementRecord {
  announcement_id: string;
  event_id: string;
  announcement_type: 'NEW' | 'UPDATED' | string;
  event_title: string;
  organizer: string;
  category: string;
  state: string;
  summary: string;
  changes: AnnouncementChange[];
  first_discovered: string;
  last_updated: string;
  source_url: string;
  event_website: string | null;
}

export interface SourceConfig {
  id: string;
  name: string;
  url: string;
  category: string;
  institution_type: string;
  discovery_method: string;
  state: string;
  enabled: boolean;
  official_priority: number;
}

export interface SourceStatusRecord {
  source_id: string;
  name: string;
  url: string;
  category: string;
  last_checked_ist: string | null;
  last_successful_extraction_ist: string | null;
  events_collected_last_run: number;
  total_checks: number;
  successful_checks: number;
  extraction_success_rate: number;
  availability: string;
  consecutive_failures: number;
  last_error: string | null;
}

export interface CollectionSummary {
  websites_checked: number;
  sources_registered: number;
  sources_active: number;
  sources_succeeded: number;
  sources_temporarily_unavailable: number;
  failed_extraction_attempts: number;
  total_active_events: number;
  new_events_discovered: number;
  updated_events: number;
  expired_events_removed: number;
  duplicates_merged: number;
}

export interface PortalMetadata {
  schema_version: string;
  project_name: string;
  timezone: string;
  last_successful_update_ist: string | null;
  last_run_status: string;
  collection_summary: CollectionSummary;
  coverage_notice: string;
}

export interface IndianRegion {
  name: string;
  code: string;
  type: 'State' | 'Union Territory';
  lat: number;
  lng: number;
  cities: string[];
}

export interface CategoriesConfig {
  event_categories: string[];
  institution_types: string[];
  event_modes: string[];
  research_domains: string[];
  scholar_opportunities: string[];
}

export type SortOption =
  | 'upcoming_date'
  | 'nearest_deadline'
  | 'recently_discovered'
  | 'recently_updated';

export interface FilterState {
  query: string;
  eventTypes: string[];
  institutionTypes: string[];
  modes: string[];
  price: 'all' | 'free' | 'paid' | 'not_announced';
  statuses: string[];
  domains: string[];
  state: string;
  sortBy: SortOption;
  scholarFlags: {
    free_registration: boolean;
    travel_grant: boolean;
    accommodation: boolean;
    student_discount: boolean;
    paper_presentation: boolean;
    participation_certificate: boolean;
  };
}

export type NavSection =
  | 'home'
  | 'all-events'
  | 'workshops'
  | 'conferences'
  | 'fdps'
  | 'seminars'
  | 'research-training'
  | 'announcements'
  | 'calendar'
  | 'about';
