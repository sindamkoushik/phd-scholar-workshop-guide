import React, { useMemo } from 'react';
import {
  AlertCircle,
  BookOpen,
  CalendarCheck,
  CalendarClock,
  CheckCircle,
  Globe,
  Sparkles,
  Tag,
  TrendingUp,
} from 'lucide-react';
import { EventRecord } from '../types';

interface StatsDashboardProps {
  events: EventRecord[];
  onQuickFilter?: (preset: string) => void;
}

export const StatsDashboard: React.FC<StatsDashboardProps> = ({ events, onQuickFilter }) => {
  const stats = useMemo(() => {
    const now = new Date();
    const todayIst = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
    const weekAgoMs = now.getTime() - 7 * 24 * 60 * 60 * 1000;

    return {
      totalActive: events.length,
      upcomingConferences: events.filter(
        (e) => e.event_status === 'Upcoming' && e.category.toLowerCase().includes('conference'),
      ).length,
      upcomingWorkshops: events.filter(
        (e) => e.event_status === 'Upcoming' && e.category.toLowerCase().includes('workshop'),
      ).length,
      ongoing: events.filter((e) => e.event_status === 'Ongoing').length,
      registrationOpen: events.filter(
        (e) =>
          e.registration_status === 'Registration open' ||
          e.registration_status === 'Deadline approaching',
      ).length,
      freeEvents: events.filter((e) => e.is_free === true || e.scholar_opportunities?.free_registration).length,
      newToday: events.filter((e) => (e.first_discovered || '').startsWith(todayIst)).length,
      addedThisWeek: events.filter((e) => {
        const ts = Date.parse(e.first_discovered || '');
        return !Number.isNaN(ts) && ts >= weekAgoMs;
      }).length,
      approachingDeadlines: events.filter((e) => e.deadline_approaching).length,
    };
  }, [events]);

  const cards = [
    { label: 'Total Active Events', value: stats.totalActive, icon: Globe, accent: 'text-blue-700 bg-blue-50', preset: 'all' },
    { label: 'Upcoming Conferences', value: stats.upcomingConferences, icon: BookOpen, accent: 'text-indigo-700 bg-indigo-50', preset: 'conferences' },
    { label: 'Upcoming Workshops', value: stats.upcomingWorkshops, icon: CalendarCheck, accent: 'text-cyan-700 bg-cyan-50', preset: 'workshops' },
    { label: 'Ongoing Events', value: stats.ongoing, icon: TrendingUp, accent: 'text-emerald-700 bg-emerald-50', preset: 'ongoing' },
    { label: 'Registration Open', value: stats.registrationOpen, icon: CheckCircle, accent: 'text-teal-700 bg-teal-50', preset: 'reg_open' },
    { label: 'Free Events', value: stats.freeEvents, icon: Tag, accent: 'text-violet-700 bg-violet-50', preset: 'free' },
    { label: 'New Events Today', value: stats.newToday, icon: Sparkles, accent: 'text-amber-700 bg-amber-50', preset: 'new' },
    { label: 'Added This Week', value: stats.addedThisWeek, icon: CalendarClock, accent: 'text-sky-700 bg-sky-50', preset: 'recent' },
    { label: 'Approaching Deadlines', value: stats.approachingDeadlines, icon: AlertCircle, accent: 'text-rose-700 bg-rose-50', preset: 'approaching' },
  ];

  return (
    <section aria-label="All-India Academic Event Statistics">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-9">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onQuickFilter?.(card.preset)}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-academic-600/40 hover:shadow"
            >
              <div className="flex items-center justify-between">
                <span className={`inline-flex rounded-lg p-1.5 ${card.accent}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3">
                <div className="text-2xl font-bold tracking-tight text-slate-900">{card.value}</div>
                <div className="mt-0.5 text-[11px] font-medium leading-tight text-slate-600 group-hover:text-slate-900">
                  {card.label}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
