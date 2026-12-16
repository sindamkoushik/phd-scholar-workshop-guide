import React, { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Download } from 'lucide-react';
import { EventRecord } from '../types';
import { downloadEventsCsv, downloadEventsIcs } from '../utils/exportUtils';
import { formatDateShort } from '../utils/formatters';

interface EventCalendarProps {
  events: EventRecord[];
  onSelectEvent: (ev: EventRecord) => void;
}

interface CalendarMarker {
  date: string;
  type: 'event' | 'reg_deadline' | 'abstract_deadline' | 'paper_deadline';
  label: string;
  event: EventRecord;
}

const MARKER_STYLES: Record<CalendarMarker['type'], string> = {
  event: 'bg-blue-100 text-blue-900 border-blue-200',
  reg_deadline: 'bg-amber-100 text-amber-900 border-amber-300',
  abstract_deadline: 'bg-purple-100 text-purple-900 border-purple-200',
  paper_deadline: 'bg-rose-100 text-rose-900 border-rose-200',
};

export const EventCalendar: React.FC<EventCalendarProps> = ({ events, onSelectEvent }) => {
  const [viewMode, setViewMode] = useState<'monthly' | 'weekly' | 'timeline'>('monthly');
  const [cursor, setCursor] = useState<Date>(() => new Date());

  const markersByDate = useMemo(() => {
    const map: Record<string, CalendarMarker[]> = {};
    const push = (dateStr: string | null, item: CalendarMarker) => {
      if (!dateStr) return;
      if (!map[dateStr]) map[dateStr] = [];
      map[dateStr].push(item);
    };

    for (const ev of events) {
      if (ev.start_date) {
        push(ev.start_date, { date: ev.start_date, type: 'event', label: `${ev.category}: ${ev.title}`, event: ev });
      }
      if (ev.registration_deadline) {
        push(ev.registration_deadline, {
          date: ev.registration_deadline,
          type: 'reg_deadline',
          label: `Reg. Deadline: ${ev.title}`,
          event: ev,
        });
      }
      if (ev.abstract_deadline) {
        push(ev.abstract_deadline, {
          date: ev.abstract_deadline,
          type: 'abstract_deadline',
          label: `Abstract Due: ${ev.title}`,
          event: ev,
        });
      }
      if (ev.paper_submission_deadline) {
        push(ev.paper_submission_deadline, {
          date: ev.paper_submission_deadline,
          type: 'paper_deadline',
          label: `Paper Due: ${ev.title}`,
          event: ev,
        });
      }
    }
    return map;
  }, [events]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthLabel = cursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  const monthDays = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const cells: (string | null)[] = [];
    for (let i = 0; i < firstDay; i += 1) cells.push(null);
    for (let d = 1; d <= totalDays; d += 1) {
      const mm = String(month + 1).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      cells.push(`${year}-${mm}-${dd}`);
    }
    return cells;
  }, [year, month]);

  const weekDays = useMemo(() => {
    const start = new Date(cursor);
    start.setDate(cursor.getDate() - cursor.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d.toISOString().slice(0, 10);
    });
  }, [cursor]);

  const timelineItems = useMemo(() => {
    const all = Object.values(markersByDate).flat();
    return all.sort((a, b) => a.date.localeCompare(b.date));
  }, [markersByDate]);

  const stepCalendar = (dir: number) => {
    const next = new Date(cursor);
    if (viewMode === 'weekly') {
      next.setDate(next.getDate() + dir * 7);
    } else {
      next.setMonth(next.getMonth() + dir);
    }
    setCursor(next);
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-slate-900">
            <CalendarIcon className="h-5 w-5 text-academic-700" />
            Academic Calendar &amp; Deadline Tracker (IST)
          </h2>
          <div className="mt-1.5 flex flex-wrap gap-2 text-[11px]">
            <span className="rounded border border-blue-200 bg-blue-100 px-2 py-0.5 font-medium text-blue-900">
              Event Start
            </span>
            <span className="rounded border border-amber-300 bg-amber-100 px-2 py-0.5 font-medium text-amber-900">
              Registration Deadline
            </span>
            <span className="rounded border border-purple-200 bg-purple-100 px-2 py-0.5 font-medium text-purple-900">
              Abstract Deadline
            </span>
            <span className="rounded border border-rose-200 bg-rose-100 px-2 py-0.5 font-medium text-rose-900">
              Full-Paper Deadline
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
            {(['monthly', 'weekly', 'timeline'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`rounded-md px-3 py-1.5 font-medium capitalize ${
                  viewMode === m ? 'bg-academic-700 text-white' : 'text-slate-700 hover:bg-white'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => downloadEventsCsv(events)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={() => downloadEventsIcs(events)}
            className="inline-flex items-center gap-1 rounded-lg border border-academic-700 bg-academic-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-academic-800"
          >
            <Download className="h-3.5 w-3.5" /> ICS Calendar
          </button>
        </div>
      </div>

      {viewMode !== 'timeline' && (
        <div className="mt-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => stepCalendar(-1)}
            className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-100"
            aria-label="Previous period"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="font-semibold text-slate-900">{monthLabel}</span>
          <button
            type="button"
            onClick={() => stepCalendar(1)}
            className="rounded-lg border border-slate-200 p-1.5 hover:bg-slate-100"
            aria-label="Next period"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {viewMode === 'monthly' && (
        <div className="mt-3 overflow-x-auto">
          <div className="grid min-w-[640px] grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-1.5">
                {d}
              </div>
            ))}
          </div>
          <div className="grid min-w-[640px] grid-cols-7 gap-1">
            {monthDays.map((iso, idx) => {
              if (!iso) {
                return <div key={`empty-${idx}`} className="min-h-[84px] rounded-lg bg-slate-50/60" />;
              }
              const items = markersByDate[iso] || [];
              return (
                <div key={iso} className="min-h-[84px] rounded-lg border border-slate-200 bg-white p-1.5">
                  <div className="text-right text-[11px] font-semibold text-slate-600">{Number(iso.slice(8))}</div>
                  <div className="mt-1 space-y-1">
                    {items.slice(0, 3).map((m, i) => (
                      <button
                        key={`${iso}-${i}`}
                        type="button"
                        onClick={() => onSelectEvent(m.event)}
                        className={`block w-full truncate rounded border px-1 py-0.5 text-left text-[10px] font-medium ${MARKER_STYLES[m.type]}`}
                        title={m.label}
                      >
                        {m.label}
                      </button>
                    ))}
                    {items.length > 3 && (
                      <div className="text-[10px] font-medium text-slate-500">+{items.length - 3} more</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {viewMode === 'weekly' && (
        <div className="mt-4 grid gap-2 sm:grid-cols-7">
          {weekDays.map((iso) => {
            const items = markersByDate[iso] || [];
            return (
              <div key={iso} className="min-h-[140px] rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
                <div className="text-xs font-bold text-slate-800">{formatDateShort(iso)}</div>
                <div className="mt-2 space-y-1.5">
                  {items.length > 0 ? (
                    items.map((m, idx) => (
                      <button
                        key={`${iso}-${idx}`}
                        type="button"
                        onClick={() => onSelectEvent(m.event)}
                        className={`block w-full rounded-md border p-1.5 text-left text-[11px] font-medium ${MARKER_STYLES[m.type]}`}
                      >
                        {m.label}
                      </button>
                    ))
                  ) : (
                    <div className="text-[11px] text-slate-400">No scheduled deadlines</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {viewMode === 'timeline' && (
        <div className="mt-4 space-y-2">
          {timelineItems.length > 0 ? (
            timelineItems.map((m, idx) => (
              <div
                key={`${m.date}-${m.event.event_id}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
              >
                <div className="flex items-center gap-3">
                  <span className="min-w-[96px] text-xs font-bold text-academic-800">{formatDateShort(m.date)}</span>
                  <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${MARKER_STYLES[m.type]}`}>
                    {m.type.replace('_', ' ')}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectEvent(m.event)}
                    className="text-left text-sm font-semibold text-slate-900 hover:text-academic-700 hover:underline"
                  >
                    {m.event.title}
                  </button>
                </div>
                <span className="text-xs text-slate-600">{m.event.organizer}</span>
              </div>
            ))
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
              No active upcoming dates or deadlines yet. Run the automated collector workflow to populate live Indian academic events.
            </div>
          )}
        </div>
      )}
    </section>
  );
};
