import React, { useState } from 'react';
import { Award, Filter, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { FilterState, IndianRegion, SortOption } from '../types';
import { DEFAULT_FILTERS } from '../utils/filterEvents';

interface SearchFilterPanelProps {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  regions: IndianRegion[];
  domains: string[];
  resultCount: number;
}

const EVENT_TYPE_OPTIONS = [
  'Workshop',
  'Conference',
  'FDP',
  'Seminar',
  'Symposium',
  'STTP',
  'Training Programme',
  'Research Programme',
];

const INSTITUTION_TYPE_OPTIONS = [
  'Government',
  'Private',
  'Central University',
  'State University',
  'IIT',
  'NIT',
  'IIIT',
  'Research Institute',
  'Professional Society',
  'Other',
];

const MODE_OPTIONS = ['Offline', 'Online', 'Hybrid'];

const STATUS_OPTIONS = [
  'Upcoming',
  'Ongoing',
  'Registration open',
  'Paper submission open',
  'Deadline approaching',
];

const SCHOLAR_OPPORTUNITY_LABELS: { key: keyof FilterState['scholarFlags']; label: string }[] = [
  { key: 'free_registration', label: 'Free Registration' },
  { key: 'travel_grant', label: 'Travel Grant / TA-DA' },
  { key: 'accommodation', label: 'Accommodation' },
  { key: 'student_discount', label: 'Student Discount' },
  { key: 'paper_presentation', label: 'Paper Presentation' },
  { key: 'participation_certificate', label: 'Participation Certificate' },
];

export const SearchFilterPanel: React.FC<SearchFilterPanelProps> = ({
  filters,
  onChange,
  regions,
  domains,
  resultCount,
}) => {
  const [expanded, setExpanded] = useState(false);

  const toggleArrayValue = (arr: string[], val: string): string[] =>
    arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val];

  const activeFilterCount =
    filters.eventTypes.length +
    filters.institutionTypes.length +
    filters.modes.length +
    filters.statuses.length +
    filters.domains.length +
    (filters.state ? 1 : 0) +
    (filters.price !== 'all' ? 1 : 0) +
    Object.values(filters.scholarFlags).filter(Boolean).length;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      {/* Primary search & sort bar */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={filters.query}
            onChange={(e) => onChange({ ...filters, query: e.target.value })}
            placeholder="Search by title, IIT/NIT/university, city, state, subject, eligibility, or date..."
            aria-label="Search academic events"
            className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-academic-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-academic-600/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filters.state}
            onChange={(e) => onChange({ ...filters, state: e.target.value })}
            aria-label="Filter by Indian state or union territory"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 focus:border-academic-600 focus:outline-none"
          >
            <option value="">All States &amp; UTs</option>
            <option value="Online">Online (Pan-India)</option>
            {regions.map((r) => (
              <option key={r.code} value={r.name}>
                {r.name}
              </option>
            ))}
          </select>

          <select
            value={filters.sortBy}
            onChange={(e) => onChange({ ...filters, sortBy: e.target.value as SortOption })}
            aria-label="Sort events"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 focus:border-academic-600 focus:outline-none"
          >
            <option value="upcoming_date">Sort: Upcoming Date</option>
            <option value="nearest_deadline">Sort: Nearest Deadline</option>
            <option value="recently_discovered">Sort: Recently Discovered</option>
            <option value="recently_updated">Sort: Recently Updated</option>
          </select>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition ${
              expanded || activeFilterCount > 0
                ? 'border-academic-600 bg-academic-50 text-academic-800'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-academic-700 px-1.5 py-0.5 text-[11px] font-bold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>

          {(activeFilterCount > 0 || filters.query) && (
            <button
              type="button"
              onClick={() => onChange(DEFAULT_FILTERS)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Research Scholar Opportunities Quick Bar */}
      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-academic-800">
          <Award className="h-3.5 w-3.5 text-amber-600" />
          Research Scholar Opportunities:
        </span>
        {SCHOLAR_OPPORTUNITY_LABELS.map((item) => {
          const active = filters.scholarFlags[item.key];
          return (
            <button
              key={item.key}
              type="button"
              onClick={() =>
                onChange({
                  ...filters,
                  scholarFlags: { ...filters.scholarFlags, [item.key]: !active },
                })
              }
              className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                active
                  ? 'border-amber-500 bg-amber-100 text-amber-950'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Expanded Multi-Filter Drawer */}
      {expanded && (
        <div className="mt-4 grid gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2 lg:grid-cols-3">
          {/* Event Type */}
          <div>
            <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <Filter className="h-3.5 w-3.5" /> Event Type
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {EVENT_TYPE_OPTIONS.map((opt) => {
                const active = filters.eventTypes.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      onChange({ ...filters, eventTypes: toggleArrayValue(filters.eventTypes, opt) })
                    }
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      active
                        ? 'border-academic-700 bg-academic-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Institution Type */}
          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Institution Type
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {INSTITUTION_TYPE_OPTIONS.map((opt) => {
                const active = filters.institutionTypes.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...filters,
                        institutionTypes: toggleArrayValue(filters.institutionTypes, opt),
                      })
                    }
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      active
                        ? 'border-academic-700 bg-academic-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mode & Price */}
          <div className="space-y-3">
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Event Mode
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {MODE_OPTIONS.map((opt) => {
                  const active = filters.modes.includes(opt);
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        onChange({ ...filters, modes: toggleArrayValue(filters.modes, opt) })
                      }
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                        active
                          ? 'border-indigo-700 bg-indigo-700 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Registration Fee
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['all', 'All'],
                    ['free', 'Free'],
                    ['paid', 'Paid'],
                    ['not_announced', 'Fee not announced'],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onChange({ ...filters, price: val })}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      filters.price === val
                        ? 'border-emerald-700 bg-emerald-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Event Status */}
          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Event Status
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {STATUS_OPTIONS.map((opt) => {
                const active = filters.statuses.includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      onChange({ ...filters, statuses: toggleArrayValue(filters.statuses, opt) })
                    }
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      active
                        ? 'border-teal-700 bg-teal-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Research Domain */}
          <div className="sm:col-span-2">
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              Research Domain
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {domains.map((dom) => {
                const active = filters.domains.includes(dom);
                return (
                  <button
                    key={dom}
                    type="button"
                    onClick={() =>
                      onChange({ ...filters, domains: toggleArrayValue(filters.domains, dom) })
                    }
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      active
                        ? 'border-academic-700 bg-academic-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {dom}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
        <span>
          Showing <strong className="text-slate-900">{resultCount}</strong> matching active events
        </span>
      </div>
    </div>
  );
};
