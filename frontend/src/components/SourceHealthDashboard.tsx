import React, { useMemo, useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, ExternalLink, Server } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PortalMetadata, SourceConfig, SourceStatusRecord } from '../types';
import { formatIstDateTime } from '../utils/formatters';

interface SourceHealthDashboardProps {
  sources: SourceConfig[];
  statuses: Record<string, SourceStatusRecord>;
  metadata: PortalMetadata | null;
}

export const SourceHealthDashboard: React.FC<SourceHealthDashboardProps> = ({
  sources,
  statuses,
  metadata,
}) => {
  const [search, setSearch] = useState('');

  const categoryChartData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const s of sources) {
      counts[s.category] = (counts[s.category] || 0) + 1;
    }
    return Object.entries(counts).map(([category, count]) => ({ category, count }));
  }, [sources]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sources
      .filter((s) => !q || s.name.toLowerCase().includes(q) || s.category.toLowerCase().includes(q) || s.state.toLowerCase().includes(q))
      .map((s) => ({ source: s, status: statuses[s.id] }));
  }, [sources, statuses, search]);

  const summary = metadata?.collection_summary;

  return (
    <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-slate-900">
          <Server className="h-5 w-5 text-academic-700" />
          System Health &amp; Source Monitoring Dashboard
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Live reliability telemetry across all registered Indian universities, IITs, NITs, IIITs, government agencies, private institutions, societies, and conference portals. Temporary failures never delete previously verified events.
        </p>
      </div>

      {/* Health KPI Row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="text-xs text-slate-500">Registered Sources</div>
          <div className="mt-1 text-2xl font-bold text-slate-900">{sources.length}</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="text-xs text-slate-500">Active Sources</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">
            {sources.filter((s) => s.enabled).length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="text-xs text-slate-500">Temporarily Unavailable</div>
          <div className="mt-1 text-2xl font-bold text-amber-700">
            {summary?.sources_temporarily_unavailable ?? 0}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="text-xs text-slate-500">Failed Attempts (Last Run)</div>
          <div className="mt-1 text-2xl font-bold text-rose-700">
            {summary?.failed_extraction_attempts ?? 0}
          </div>
        </div>
      </div>

      {/* Recharts Source Distribution */}
      <div className="rounded-xl border border-slate-200 p-4">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Monitored Sources by Category
        </h3>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryChartData} margin={{ top: 8, right: 16, left: 0, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="category" tick={{ fontSize: 11 }} interval={0} angle={-12} textAnchor="end" />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#1e40af" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Registry Table */}
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900">Source Registry ({rows.length})</h3>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter sources by name, category, or state..."
            className="w-full max-w-xs rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-academic-600 focus:outline-none"
          />
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 font-semibold text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Source</th>
                <th className="px-4 py-2.5">Category</th>
                <th className="px-4 py-2.5">Availability</th>
                <th className="px-4 py-2.5">Success Rate</th>
                <th className="px-4 py-2.5">Last Checked (IST)</th>
                <th className="px-4 py-2.5">Events</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {rows.map(({ source, status }) => {
                const avail = status?.availability || (source.enabled ? 'Pending first run' : 'Disabled');
                return (
                  <tr key={source.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5">
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-academic-700 hover:underline"
                      >
                        {source.name} <ExternalLink className="h-3 w-3" />
                      </a>
                      {status?.last_error && (
                        <div className="mt-0.5 text-[11px] text-rose-600">{status.last_error}</div>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{source.category}</td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          avail === 'Active'
                            ? 'bg-emerald-50 text-emerald-800'
                            : avail === 'Temporarily Unavailable'
                              ? 'bg-amber-50 text-amber-900'
                              : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {avail === 'Active' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : avail === 'Temporarily Unavailable' ? (
                          <AlertTriangle className="h-3 w-3" />
                        ) : (
                          <Activity className="h-3 w-3" />
                        )}
                        {avail}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">
                      {status ? `${status.extraction_success_rate}%` : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">
                      {status?.last_checked_ist ? formatIstDateTime(status.last_checked_ist) : 'Pending'}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">
                      {status?.events_collected_last_run ?? 0}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
