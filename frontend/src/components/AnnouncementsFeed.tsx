import React, { useState } from 'react';
import { Bell, ExternalLink, RefreshCw, Sparkles } from 'lucide-react';
import { AnnouncementRecord } from '../types';
import { formatIstDateTime, isSafeExternalUrl } from '../utils/formatters';

interface AnnouncementsFeedProps {
  announcements: AnnouncementRecord[];
  limit?: number;
}

export const AnnouncementsFeed: React.FC<AnnouncementsFeedProps> = ({ announcements, limit }) => {
  const [filterType, setFilterType] = useState<'ALL' | 'NEW' | 'UPDATED'>('ALL');

  const filtered = announcements.filter((a) =>
    filterType === 'ALL' ? true : a.announcement_type === filterType,
  );
  const displayed = limit ? filtered.slice(0, limit) : filtered;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-slate-900">
            <Bell className="h-5 w-5 text-amber-600" />
            Latest Discoveries &amp; Announcements
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Automatically tracked new event notifications, extended deadlines, revised dates, brochures, and venue updates.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
          {(['ALL', 'NEW', 'UPDATED'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={`rounded-md px-3 py-1 font-semibold ${
                filterType === t ? 'bg-academic-700 text-white' : 'text-slate-700 hover:bg-white'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {displayed.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-600">
            No new or updated announcements recorded yet. When the daily GitHub Actions collector discovers new workshops, conferences, or deadline changes, they appear here automatically.
          </div>
        ) : (
          displayed.map((ann) => {
            const isNew = ann.announcement_type === 'NEW';
            const link = isSafeExternalUrl(ann.event_website) ? ann.event_website! : ann.source_url;
            return (
              <article
                key={ann.announcement_id}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-academic-600/40"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                        isNew ? 'bg-amber-100 text-amber-900' : 'bg-indigo-100 text-indigo-900'
                      }`}
                    >
                      {isNew ? <Sparkles className="h-3 w-3" /> : <RefreshCw className="h-3 w-3" />}
                      {ann.announcement_type}
                    </span>
                    <span className="text-xs font-medium text-slate-600">{ann.category}</span>
                    <span className="text-xs text-slate-400">•</span>
                    <span className="text-xs text-slate-600">{ann.state}</span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    Updated: {formatIstDateTime(ann.last_updated)}
                  </span>
                </div>

                <h3 className="mt-2 font-serif text-sm font-bold text-slate-900">{ann.event_title}</h3>
                <p className="mt-0.5 text-xs font-medium text-slate-700">{ann.organizer}</p>
                <p className="mt-1.5 text-xs text-slate-600">{ann.summary}</p>

                {ann.changes.length > 0 && (
                  <ul className="mt-2 space-y-1 rounded-lg bg-white p-2.5 text-xs text-slate-700">
                    {ann.changes.map((ch) => (
                      <li key={`${ann.announcement_id}-${ch.field}`}>
                        <strong>{ch.label}:</strong>{' '}
                        <span className="text-slate-400 line-through">{ch.old_value || 'Not announced'}</span>{' '}
                        &rarr; <span className="font-semibold text-emerald-800">{ch.new_value}</span>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>First discovered: {formatIstDateTime(ann.first_discovered)}</span>
                  {isSafeExternalUrl(link) && (
                    <a
                      href={link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-academic-700 hover:underline"
                    >
                      Official Source (External) <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
};
