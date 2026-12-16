import React from 'react';
import { Activity, AlertTriangle, CheckCircle2, Clock, RefreshCw, Trash2 } from 'lucide-react';
import { PortalMetadata } from '../types';
import { formatIstDateTime } from '../utils/formatters';

interface FreshnessBarProps {
  metadata: PortalMetadata | null;
}

export const FreshnessBar: React.FC<FreshnessBarProps> = ({ metadata }) => {
  const s = metadata?.collection_summary;

  return (
    <section
      aria-label="Automated collection freshness indicator"
      className="border-b border-slate-200 bg-slate-100/90"
    >
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs text-slate-700 sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 font-medium text-slate-900">
          <Clock className="h-4 w-4 text-academic-700" />
          <span>
            Last successful update:{' '}
            <strong className="font-semibold text-academic-800">
              {formatIstDateTime(metadata?.last_successful_update_ist)}
            </strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1">
            <Activity className="h-3.5 w-3.5 text-blue-600" />
            Websites checked: <strong>{s?.websites_checked ?? 0}</strong>
          </span>
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            New: <strong>{s?.new_events_discovered ?? 0}</strong>
          </span>
          <span className="inline-flex items-center gap-1">
            <RefreshCw className="h-3.5 w-3.5 text-indigo-600" />
            Updated: <strong>{s?.updated_events ?? 0}</strong>
          </span>
          <span className="inline-flex items-center gap-1">
            <Trash2 className="h-3.5 w-3.5 text-slate-500" />
            Expired removed: <strong>{s?.expired_events_removed ?? 0}</strong>
          </span>
          <span className="inline-flex items-center gap-1">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
            Unavailable sources: <strong>{s?.sources_temporarily_unavailable ?? 0}</strong>
          </span>
        </div>
      </div>
    </section>
  );
};
