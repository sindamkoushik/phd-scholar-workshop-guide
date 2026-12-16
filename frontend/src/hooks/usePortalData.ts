import { useEffect, useState } from 'react';
import {
  AnnouncementRecord,
  CategoriesConfig,
  EventRecord,
  IndianRegion,
  PortalMetadata,
  SourceConfig,
  SourceStatusRecord,
} from '../types';

export interface PortalDataState {
  loading: boolean;
  error: string | null;
  events: EventRecord[];
  announcements: AnnouncementRecord[];
  sources: SourceConfig[];
  sourceStatuses: Record<string, SourceStatusRecord>;
  metadata: PortalMetadata | null;
  regions: IndianRegion[];
  categories: CategoriesConfig | null;
  githubRepo: string;
}

function getTodayIstIso(): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  return formatter.format(new Date());
}

async function fetchJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error(`Failed to load ${path} (HTTP ${res.status})`);
  }
  return res.json() as Promise<T>;
}

export function usePortalData(): PortalDataState {
  const [state, setState] = useState<PortalDataState>({
    loading: true,
    error: null,
    events: [],
    announcements: [],
    sources: [],
    sourceStatuses: {},
    metadata: null,
    regions: [],
    categories: null,
    githubRepo: 'YOUR_GITHUB_USERNAME/phd-scholar-workshop-guide',
  });

  useEffect(() => {
    let active = true;

    async function loadAll() {
      try {
        const base = './data';
        const [
          eventsRes,
          announcementsRes,
          sourcesRes,
          statusRes,
          metadataRes,
          statesRes,
          categoriesRes,
          settingsRes,
        ] = await Promise.all([
          fetchJson<{ events: EventRecord[] }>(`${base}/events.json`),
          fetchJson<{ announcements: AnnouncementRecord[] }>(`${base}/announcements.json`),
          fetchJson<{ sources: SourceConfig[] }>(`${base}/sources.json`),
          fetchJson<{ sources: Record<string, SourceStatusRecord> }>(`${base}/source_status.json`),
          fetchJson<PortalMetadata>(`${base}/metadata.json`),
          fetchJson<{ regions: IndianRegion[] }>(`${base}/states.json`),
          fetchJson<CategoriesConfig>(`${base}/categories.json`),
          fetchJson<{ github?: { repository?: string } }>(`${base}/settings.json`).catch(() => ({ github: undefined })),
        ]);

        // Defense-in-depth: never display expired events on the public website
        const todayIst = getTodayIstIso();
        const activeEvents = (eventsRes.events || []).filter((ev) => {
          if (ev.event_status === 'Expired') return false;
          if (!ev.date_uncertain && ev.end_date && ev.end_date < todayIst) return false;
          return true;
        });

        if (active) {
          setState({
            loading: false,
            error: null,
            events: activeEvents,
            announcements: announcementsRes.announcements || [],
            sources: sourcesRes.sources || [],
            sourceStatuses: statusRes.sources || {},
            metadata: metadataRes,
            regions: statesRes.regions || [],
            categories: categoriesRes,
            githubRepo: settingsRes.github?.repository || 'YOUR_GITHUB_USERNAME/phd-scholar-workshop-guide',
          });
        }
      } catch (err) {
        if (active) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: err instanceof Error ? err.message : 'Unable to load portal datasets.',
          }));
        }
      }
    }

    loadAll();
    return () => {
      active = false;
    };
  }, []);

  return state;
}
