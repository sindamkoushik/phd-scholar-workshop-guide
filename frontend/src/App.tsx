import React, { useMemo, useState } from 'react';
import { AlertCircle, BookOpenCheck, Download, PlusCircle } from 'lucide-react';
import { AnnouncementsFeed } from './components/AnnouncementsFeed';
import { EventCalendar } from './components/EventCalendar';
import { EventCard } from './components/EventCard';
import { EventDetailModal } from './components/EventDetailModal';
import { Footer } from './components/Footer';
import { FreshnessBar } from './components/FreshnessBar';
import { Header } from './components/Header';
import { IndiaMap } from './components/IndiaMap';
import { SearchFilterPanel } from './components/SearchFilterPanel';
import { SourceHealthDashboard } from './components/SourceHealthDashboard';
import { StatsDashboard } from './components/StatsDashboard';
import { SubmitEventModal } from './components/SubmitEventModal';
import { usePortalData } from './hooks/usePortalData';
import { EventRecord, FilterState, NavSection } from './types';
import { downloadEventsCsv, downloadEventsIcs } from './utils/exportUtils';
import { DEFAULT_FILTERS, filterAndSortEvents } from './utils/filterEvents';

const SECTION_PRESETS: Partial<Record<NavSection, Partial<FilterState>>> = {
  'all-events': { eventTypes: [] },
  workshops: { eventTypes: ['Workshop'] },
  conferences: { eventTypes: ['Conference'] },
  fdps: { eventTypes: ['FDP'] },
  seminars: { eventTypes: ['Seminar', 'Symposium'] },
  'research-training': { eventTypes: ['STTP', 'Training Programme', 'Research Programme'] },
};

const SECTION_TITLES: Record<NavSection, string> = {
  home: 'All-India Academic Event Discovery Dashboard',
  'all-events': 'All Active Academic Events Across India',
  workshops: 'Academic & Technical Workshops',
  conferences: 'National & International Conferences in India',
  fdps: 'Faculty Development Programmes (FDPs)',
  seminars: 'Seminars & Symposiums',
  'research-training': 'STTPs & Research Training Programmes',
  announcements: 'Latest Discoveries & Announcements',
  calendar: 'Academic Calendar & Deadline Tracker',
  about: 'About, Methodology & System Health',
};

export const App: React.FC = () => {
  const {
    loading,
    error,
    events,
    announcements,
    sources,
    sourceStatuses,
    metadata,
    regions,
    categories,
    githubRepo,
  } = usePortalData();

  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [selectedEvent, setSelectedEvent] = useState<EventRecord | null>(null);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);

  const handleNavigate = (section: NavSection) => {
    setActiveSection(section);
    if (section in SECTION_PRESETS) {
      setFilters({ ...DEFAULT_FILTERS, ...SECTION_PRESETS[section] });
    } else if (section === 'home') {
      setFilters(DEFAULT_FILTERS);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleQuickFilter = (preset: string) => {
    setActiveSection('all-events');
    if (preset === 'conferences') {
      setFilters({ ...DEFAULT_FILTERS, eventTypes: ['Conference'], statuses: ['Upcoming'] });
    } else if (preset === 'workshops') {
      setFilters({ ...DEFAULT_FILTERS, eventTypes: ['Workshop'], statuses: ['Upcoming'] });
    } else if (preset === 'ongoing') {
      setFilters({ ...DEFAULT_FILTERS, statuses: ['Ongoing'] });
    } else if (preset === 'reg_open') {
      setFilters({ ...DEFAULT_FILTERS, statuses: ['Registration open'] });
    } else if (preset === 'free') {
      setFilters({ ...DEFAULT_FILTERS, price: 'free' });
    } else if (preset === 'approaching') {
      setFilters({ ...DEFAULT_FILTERS, statuses: ['Deadline approaching'] });
    } else if (preset === 'new' || preset === 'recent') {
      setFilters({ ...DEFAULT_FILTERS, sortBy: 'recently_discovered' });
    } else {
      setFilters(DEFAULT_FILTERS);
    }
  };

  const filteredEvents = useMemo(() => filterAndSortEvents(events, filters), [events, filters]);
  const domains = categories?.research_domains || [];

  const isEventListingPage = [
    'all-events',
    'workshops',
    'conferences',
    'fdps',
    'seminars',
    'research-training',
  ].includes(activeSection);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Header
        activeSection={activeSection}
        onNavigate={handleNavigate}
        onOpenSubmit={() => setSubmitModalOpen(true)}
        announcementCount={announcements.length}
      />
      <FreshnessBar metadata={metadata} />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-8 px-4 py-6 sm:px-6 lg:px-8">
        {loading && (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600 shadow-sm">
            Loading live All-India academic event datasets...
          </div>
        )}

        {error && (
          <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <strong>Could not load portal datasets:</strong> {error}
            </div>
          </div>
        )}

        {!loading && !error && activeSection === 'home' && (
          <>
            <StatsDashboard events={events} onQuickFilter={handleQuickFilter} />

            <SearchFilterPanel
              filters={filters}
              onChange={setFilters}
              regions={regions}
              domains={domains}
              resultCount={filteredEvents.length}
            />

            {/* Featured / Filtered Active Events */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-xl font-bold text-slate-900">
                  Active Workshops, Conferences &amp; Research Events
                </h2>
                <div className="flex items-center gap-2">
                  {filteredEvents.length > 0 && (
                    <>
                      <button
                        type="button"
                        onClick={() => downloadEventsCsv(filteredEvents)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Download className="h-3.5 w-3.5" /> Export CSV
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadEventsIcs(filteredEvents)}
                        className="inline-flex items-center gap-1 rounded-lg border border-academic-700 bg-academic-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-academic-800"
                      >
                        <Download className="h-3.5 w-3.5" /> Export ICS
                      </button>
                    </>
                  )}
                </div>
              </div>

              {filteredEvents.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                  <BookOpenCheck className="mx-auto h-10 w-10 text-academic-700/60" />
                  <h3 className="mt-3 font-serif text-base font-bold text-slate-900">
                    {events.length === 0
                      ? 'Ready for Live Automated Discovery (Real Data Only)'
                      : 'No active events match your current filters'}
                  </h3>
                  <p className="mx-auto mt-1.5 max-w-xl text-sm text-slate-600">
                    {events.length === 0
                      ? 'This portal strictly prohibits fabricated or sample events. Trigger the "Daily All-India Event Collection" GitHub Actions workflow (or run `python -m collector.main`) to populate verified real events from the 44+ registered Indian academic sources.'
                      : 'Try clearing one or more filters or switching to All States & UTs.'}
                  </p>
                  <div className="mt-4 flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSubmitModalOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-academic-700 px-4 py-2 text-xs font-semibold text-white hover:bg-academic-800"
                    >
                      <PlusCircle className="h-4 w-4" /> Suggest a Verified Event
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {filteredEvents.slice(0, 12).map((ev) => (
                    <EventCard key={ev.event_id} event={ev} onSelect={setSelectedEvent} />
                  ))}
                </div>
              )}

              {filteredEvents.length > 12 && (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setActiveSection('all-events')}
                    className="rounded-xl border border-academic-700 bg-white px-5 py-2.5 text-sm font-semibold text-academic-800 hover:bg-academic-50"
                  >
                    View All {filteredEvents.length} Matching Events
                  </button>
                </div>
              )}
            </section>

            {/* All-India Interactive Map */}
            <IndiaMap
              events={events}
              regions={regions}
              selectedState={filters.state}
              onSelectState={(stateName) => setFilters((prev) => ({ ...prev, state: stateName }))}
              onSelectOnline={() =>
                setFilters((prev) => ({ ...prev, state: '', modes: ['Online'] }))
              }
            />

            {/* Latest Discoveries & Announcements */}
            <AnnouncementsFeed announcements={announcements} limit={6} />
          </>
        )}

        {!loading && !error && isEventListingPage && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-2xl font-bold text-slate-900">
                {SECTION_TITLES[activeSection]}
              </h2>
              {filteredEvents.length > 0 && (
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => downloadEventsCsv(filteredEvents)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" /> CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadEventsIcs(filteredEvents)}
                    className="inline-flex items-center gap-1 rounded-lg bg-academic-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-academic-800"
                  >
                    <Download className="h-3.5 w-3.5" /> ICS
                  </button>
                </div>
              )}
            </div>

            <SearchFilterPanel
              filters={filters}
              onChange={setFilters}
              regions={regions}
              domains={domains}
              resultCount={filteredEvents.length}
            />

            {filteredEvents.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
                No active events found for this category and filter selection yet.
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {filteredEvents.map((ev) => (
                  <EventCard key={ev.event_id} event={ev} onSelect={setSelectedEvent} />
                ))}
              </div>
            )}
          </div>
        )}

        {!loading && !error && activeSection === 'announcements' && (
          <AnnouncementsFeed announcements={announcements} />
        )}

        {!loading && !error && activeSection === 'calendar' && (
          <EventCalendar events={events} onSelectEvent={setSelectedEvent} />
        )}

        {!loading && !error && activeSection === 'about' && (
          <div className="space-y-8">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="font-serif text-2xl font-bold text-slate-900">
                About PhD Scholar Workshop &amp; Conference Guide
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-700">
                <strong>PhD Scholar Workshop &amp; Conference Guide</strong> is an automated All-India academic discovery and monitoring platform built for PhD scholars, postgraduate and undergraduate students, research fellows, and faculty members across all 28 States and 8 Union Territories of India.
              </p>
              <div className="mt-5 grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-4">
                  <h3 className="text-sm font-bold text-slate-900">Daily Automated Discovery</h3>
                  <p className="mt-1 text-xs text-slate-600">
                    Runs every day at 06:17 AM IST via GitHub Actions, monitoring government bodies (AICTE, UGC, DST, ANRF/SERB, CSIR, DBT, ICMR, INFLIBNET), IITs, NITs, IIITs, IISc, IISERs, central/state/private universities, professional societies (IEEE, ACM, ISTE, IETE, CSI, IEI), and conference portals.
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <h3 className="text-sm font-bold text-slate-900">Intelligent Expiry &amp; Deduplication</h3>
                  <p className="mt-1 text-xs text-slate-600">
                    Evaluates dates in Asia/Kolkata (IST). Closed registration or paper deadlines never prematurely hide an upcoming event. Expired events are automatically removed once the event itself ends. Duplicate listings are merged in favor of the official organizer webpage.
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4">
                  <h3 className="text-sm font-bold text-slate-900">Real Data Only &amp; Verification Queue</h3>
                  <p className="mt-1 text-xs text-slate-600">
                    Every published event links back to its original source URL. Community event suggestions enter a GitHub Issues verification queue and are never published unverified.
                  </p>
                </div>
              </div>
              <div className="mt-5">
                <button
                  type="button"
                  onClick={() => setSubmitModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-academic-700 px-4 py-2 text-xs font-semibold text-white hover:bg-academic-800"
                >
                  <PlusCircle className="h-4 w-4" /> Suggest a New Event or Source
                </button>
              </div>
            </section>

            <SourceHealthDashboard
              sources={sources}
              statuses={sourceStatuses}
              metadata={metadata}
            />
          </div>
        )}
      </main>

      <Footer metadata={metadata} githubRepo={githubRepo} />

      <EventDetailModal event={selectedEvent} onClose={() => setSelectedEvent(null)} />
      <SubmitEventModal
        open={submitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
        githubRepo={githubRepo}
      />
    </div>
  );
};

export default App;
