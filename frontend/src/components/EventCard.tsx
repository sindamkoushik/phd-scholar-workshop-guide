import React from 'react';
import {
  Building2,
  Calendar,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Info,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { EventRecord } from '../types';
import {
  formatDateRange,
  formatDateShort,
  getModeBadgeClass,
  getStatusBadgeClass,
  isSafeExternalUrl,
} from '../utils/formatters';
import { downloadEventsIcs } from '../utils/exportUtils';

interface EventCardProps {
  event: EventRecord;
  onSelect: (event: EventRecord) => void;
}

export const EventCard: React.FC<EventCardProps> = ({ event, onSelect }) => {
  const regUrl = isSafeExternalUrl(event.registration_url)
    ? event.registration_url
    : isSafeExternalUrl(event.event_website)
      ? event.event_website
      : isSafeExternalUrl(event.source_url)
        ? event.source_url
        : null;

  const hasBrochure = isSafeExternalUrl(event.brochure_url);
  const locationText =
    event.mode === 'Online'
      ? 'Online (Pan-India)'
      : [event.city, event.state].filter((x) => x && x !== 'Not announced').join(', ') || 'India';

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-academic-600/50 hover:shadow-md">
      <div>
        {/* Top badges */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-md bg-academic-800 px-2.5 py-0.5 text-[11px] font-semibold text-white">
            {event.category}
          </span>
          <span className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${getModeBadgeClass(event.mode)}`}>
            {event.mode}
          </span>
          <span className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${getStatusBadgeClass(event.event_status)}`}>
            {event.event_status}
          </span>
          {event.is_new && (
            <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
              <Sparkles className="h-3 w-3" /> NEW
            </span>
          )}
          {!event.is_new && event.is_updated && (
            <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-900">
              UPDATED
            </span>
          )}
        </div>

        {/* Title & Subject */}
        <h3 className="mt-3 font-serif text-base font-bold leading-snug text-slate-900">
          <button
            type="button"
            onClick={() => onSelect(event)}
            className="text-left hover:text-academic-700 hover:underline focus:outline-none"
          >
            {event.title}
          </button>
        </h3>
        <p className="mt-1 text-xs font-medium text-academic-700">{event.subject}</p>

        {/* Core Metadata */}
        <dl className="mt-3 space-y-1.5 text-xs text-slate-600">
          <div className="flex items-start gap-2">
            <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <dd className="line-clamp-1">
              <span className="font-medium text-slate-800">{event.organizer}</span>
              {event.organizer_type !== 'Other' && (
                <span className="ml-1.5 text-slate-500">({event.organizer_type})</span>
              )}
            </dd>
          </div>
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <dd>{locationText}</dd>
          </div>
          <div className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <dd className="font-medium text-slate-800">
              {formatDateRange(event.start_date, event.end_date, event.end_date_inferred)}
            </dd>
          </div>
          <div className="flex items-start gap-2">
            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <dd>
              Reg. deadline:{' '}
              <span className="font-medium text-slate-800">
                {formatDateShort(event.registration_deadline)}
              </span>
            </dd>
          </div>
        </dl>

        {/* Registration status & fee */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span
            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${getStatusBadgeClass(
              event.registration_status,
            )}`}
          >
            {event.registration_status}
          </span>
          {event.registration_fee && event.registration_fee !== 'Not announced' && (
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
              Fee: {event.registration_fee}
            </span>
          )}
          {event.scholar_opportunities?.travel_grant && (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900">
              Travel Grant
            </span>
          )}
        </div>
      </div>

      {/* Footer actions */}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        {regUrl && (
          <a
            href={regUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-academic-700 px-3 py-2 text-xs font-semibold text-white transition hover:bg-academic-800"
          >
            Official Registration
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
        {hasBrochure && (
          <a
            href={event.brochure_url!}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            title="Download official brochure (external link)"
          >
            <FileText className="h-3.5 w-3.5 text-rose-600" />
            Brochure
          </a>
        )}
        <button
          type="button"
          onClick={() => downloadEventsIcs([event], `${event.event_id}.ics`)}
          className="inline-flex items-center rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          title="Download ICS calendar invite"
          aria-label="Download ICS calendar invite"
        >
          <Download className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onSelect(event)}
          className="inline-flex items-center rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          title="View full event details"
          aria-label="View full event details"
        >
          <Info className="h-3.5 w-3.5" />
        </button>
      </div>
    </article>
  );
};
