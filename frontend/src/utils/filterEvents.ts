import { EventRecord, FilterState } from '../types';

export const DEFAULT_FILTERS: FilterState = {
  query: '',
  eventTypes: [],
  institutionTypes: [],
  modes: [],
  price: 'all',
  statuses: [],
  domains: [],
  state: '',
  sortBy: 'upcoming_date',
  scholarFlags: {
    free_registration: false,
    travel_grant: false,
    accommodation: false,
    student_discount: false,
    paper_presentation: false,
    participation_certificate: false,
  },
};

function matchesEventType(ev: EventRecord, selectedTypes: string[]): boolean {
  if (selectedTypes.length === 0) return true;
  const catLow = ev.category.toLowerCase();
  return selectedTypes.some((t) => {
    const tl = t.toLowerCase();
    if (tl === 'workshop') return catLow.includes('workshop');
    if (tl === 'conference') return catLow.includes('conference');
    if (tl === 'fdp') return catLow.includes('fdp');
    if (tl === 'sttp') return catLow.includes('sttp');
    if (tl === 'seminar') return catLow.includes('seminar');
    if (tl === 'symposium') return catLow.includes('symposium');
    if (tl === 'training programme') return catLow.includes('training') || catLow.includes('sttp');
    if (tl === 'research programme') return catLow.includes('research');
    return catLow === tl;
  });
}

function matchesStatus(ev: EventRecord, selectedStatuses: string[]): boolean {
  if (selectedStatuses.length === 0) return true;
  return selectedStatuses.some((st) => {
    const s = st.toLowerCase();
    if (s === 'upcoming') return ev.event_status === 'Upcoming';
    if (s === 'ongoing') return ev.event_status === 'Ongoing';
    if (s === 'registration open') {
      return (
        ev.registration_status === 'Registration open' ||
        ev.registration_status === 'Deadline approaching'
      );
    }
    if (s === 'paper submission open') {
      return (
        ev.paper_submission_status === 'Paper submission open' ||
        ev.paper_submission_status === 'Deadline approaching'
      );
    }
    if (s === 'deadline approaching') return ev.deadline_approaching;
    return false;
  });
}

export function filterAndSortEvents(events: EventRecord[], filters: FilterState): EventRecord[] {
  const q = filters.query.trim().toLowerCase();

  const filtered = events.filter((ev) => {
    if (q) {
      const haystack = [
        ev.title,
        ev.organizer,
        ev.host_institution,
        ev.state,
        ev.city,
        ev.venue,
        ev.subject,
        ev.category,
        ev.eligibility,
        ev.mode,
        ev.start_date || '',
        ev.main_topics.join(' '),
        ev.target_audience.join(' '),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    if (!matchesEventType(ev, filters.eventTypes)) return false;

    if (
      filters.institutionTypes.length > 0 &&
      !filters.institutionTypes.includes(ev.organizer_type)
    ) {
      return false;
    }

    if (filters.modes.length > 0 && !filters.modes.includes(ev.mode)) {
      return false;
    }

    if (filters.price === 'free' && ev.is_free !== true) return false;
    if (filters.price === 'paid' && ev.is_free !== false) return false;
    if (filters.price === 'not_announced' && ev.is_free !== null) return false;

    if (!matchesStatus(ev, filters.statuses)) return false;

    if (filters.domains.length > 0 && !filters.domains.includes(ev.subject)) {
      return false;
    }

    if (filters.state && ev.state.toLowerCase() !== filters.state.toLowerCase()) {
      return false;
    }

    // Research Scholar Opportunities filters
    const opp = ev.scholar_opportunities;
    if (filters.scholarFlags.free_registration && !opp?.free_registration && ev.is_free !== true) {
      return false;
    }
    if (filters.scholarFlags.travel_grant && !opp?.travel_grant) return false;
    if (filters.scholarFlags.accommodation && !opp?.accommodation) return false;
    if (filters.scholarFlags.student_discount && !opp?.student_discount) return false;
    if (filters.scholarFlags.paper_presentation && !opp?.paper_presentation) return false;
    if (filters.scholarFlags.participation_certificate && !opp?.participation_certificate) {
      return false;
    }

    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (filters.sortBy === 'upcoming_date') {
      return (a.start_date || '9999-12-31').localeCompare(b.start_date || '9999-12-31');
    }
    if (filters.sortBy === 'nearest_deadline') {
      const da = a.registration_deadline || a.paper_submission_deadline || '9999-12-31';
      const db = b.registration_deadline || b.paper_submission_deadline || '9999-12-31';
      return da.localeCompare(db);
    }
    if (filters.sortBy === 'recently_discovered') {
      return (b.first_discovered || '').localeCompare(a.first_discovered || '');
    }
    return (b.last_updated || '').localeCompare(a.last_updated || '');
  });

  return sorted;
}
