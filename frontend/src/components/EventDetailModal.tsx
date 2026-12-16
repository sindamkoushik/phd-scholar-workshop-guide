import React from 'react';
import { Calendar, Download, ExternalLink, FileText, MapPin, ShieldCheck, X } from 'lucide-react';
import { EventRecord } from '../types';
import { formatDateRange, formatDateShort, formatIstDateTime, isSafeExternalUrl } from '../utils/formatters';
import { downloadEventsIcs } from '../utils/exportUtils';

interface EventDetailModalProps {
  event: EventRecord | null;
  onClose: () => void;
}

export const EventDetailModal: React.FC<EventDetailModalProps> = ({ event, onClose }) => {
  if (!event) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="sticky top-0 flex items-start justify-between gap-4 border-b border-slate-200 bg-white px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-academic-800 px-2.5 py-0.5 text-xs font-semibold text-white">
                {event.category}
              </span>
              <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                {event.mode}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                <ShieldCheck className="h-3.5 w-3.5" />
                {event.verification_status}
              </span>
            </div>
            <h2 id="event-modal-title" className="mt-2 font-serif text-xl font-bold text-slate-900">
              {event.title}
            </h2>
            <p className="mt-0.5 text-sm font-medium text-academic-700">{event.subject}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5 text-sm text-slate-700">
          <div className="grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Organizer</div>
              <div className="mt-0.5 font-medium text-slate-900">{event.organizer}</div>
              <div className="text-xs text-slate-500">
                Type: {event.organizer_type} | Host: {event.host_institution}
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Location &amp; Venue</div>
              <div className="mt-0.5 flex items-start gap-1.5 font-medium text-slate-900">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-academic-700" />
                <span>
                  {event.mode === 'Online'
                    ? 'Online (Pan-India)'
                    : `${event.venue !== 'Not announced' ? event.venue + ', ' : ''}${event.city}, ${event.state}`}
                </span>
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Event Dates (IST)</div>
              <div className="mt-0.5 flex items-center gap-1.5 font-medium text-slate-900">
                <Calendar className="h-4 w-4 text-academic-700" />
                {formatDateRange(event.start_date, event.end_date, event.end_date_inferred)}
              </div>
              <div className="text-xs text-slate-500">Status: {event.event_status}</div>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Key Deadlines</div>
              <div className="mt-0.5 space-y-0.5 text-xs">
                <div>Registration: <strong>{formatDateShort(event.registration_deadline)}</strong> ({event.registration_status})</div>
                {event.abstract_deadline && (
                  <div>Abstract submission: <strong>{formatDateShort(event.abstract_deadline)}</strong></div>
                )}
                {event.paper_submission_deadline && (
                  <div>Paper submission: <strong>{formatDateShort(event.paper_submission_deadline)}</strong></div>
                )}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Registration Fee</h3>
              <p className="mt-1 font-medium text-slate-900">{event.registration_fee}</p>
            </div>
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Eligibility &amp; Audience</h3>
              <p className="mt-1 text-slate-900">{event.eligibility}</p>
              {event.target_audience.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {event.target_audience.map((aud) => (
                    <span key={aud} className="rounded bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-800">
                      {aud}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {event.main_topics.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Main Topics</h3>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {event.main_topics.map((t) => (
                  <span key={t} className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          )}

          {event.resource_persons.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Resource Persons / Speakers</h3>
              <p className="mt-1 text-slate-800">{event.resource_persons.join(', ')}</p>
            </div>
          )}

          <div className="grid gap-3 border-t border-slate-200 pt-4 text-xs text-slate-600 sm:grid-cols-2">
            <div>Contact: <strong className="text-slate-900">{event.contact_info}</strong></div>
            <div>First discovered: {formatIstDateTime(event.first_discovered)}</div>
            <div>Last verified: {formatIstDateTime(event.last_verified)}</div>
            <div>Last updated: {formatIstDateTime(event.last_updated)}</div>
          </div>

          {/* Official External Links */}
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 pt-4">
            {isSafeExternalUrl(event.registration_url) && (
              <a
                href={event.registration_url!}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-academic-700 px-4 py-2 text-xs font-semibold text-white hover:bg-academic-800"
              >
                Official Registration (External) <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            {isSafeExternalUrl(event.event_website) && (
              <a
                href={event.event_website!}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                Event Website (External) <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            {isSafeExternalUrl(event.brochure_url) && (
              <a
                href={event.brochure_url!}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100"
              >
                <FileText className="h-3.5 w-3.5" /> Official Brochure (External)
              </a>
            )}
            <button
              type="button"
              onClick={() => downloadEventsIcs([event], `${event.event_id}.ics`)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Add to Calendar (.ics)
            </button>
          </div>

          <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
            <div>
              Primary Source (External):{' '}
              <a
                href={event.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all text-academic-700 underline"
              >
                {event.source_url}
              </a>
            </div>
            {event.additional_sources.length > 0 && (
              <div className="mt-1">
                Also listed on {event.additional_sources.length} additional source(s).
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
