import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Globe, MapPin } from 'lucide-react';
import { EventRecord, IndianRegion } from '../types';

interface IndiaMapProps {
  events: EventRecord[];
  regions: IndianRegion[];
  selectedState: string;
  onSelectState: (stateName: string) => void;
  onSelectOnline: () => void;
}

const MAP_CATEGORIES = ['All', 'Workshop', 'Conference', 'FDP', 'Seminar', 'STTP'];

export const IndiaMap: React.FC<IndiaMapProps> = ({
  events,
  regions,
  selectedState,
  onSelectState,
  onSelectOnline,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const filteredEvents = useMemo(() => {
    if (categoryFilter === 'All') return events;
    const target = categoryFilter.toLowerCase();
    return events.filter((e) => e.category.toLowerCase().includes(target));
  }, [events, categoryFilter]);

  const onlineCount = useMemo(
    () => filteredEvents.filter((e) => e.mode === 'Online').length,
    [filteredEvents],
  );

  const stateCounts = useMemo(() => {
    const counts: Record<string, EventRecord[]> = {};
    for (const ev of filteredEvents) {
      if (ev.mode === 'Online') continue;
      if (!ev.state || ev.state === 'Not announced') continue;
      if (!counts[ev.state]) counts[ev.state] = [];
      counts[ev.state].push(ev);
    }
    return counts;
  }, [filteredEvents]);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [22.5937, 78.9629],
      zoom: 5,
      minZoom: 4,
      maxZoom: 11,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      markersLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const region of regions) {
      const list = stateCounts[region.name] || [];
      const count = list.length;
      const isSelected = selectedState.toLowerCase() === region.name.toLowerCase();

      const radius = count > 0 ? Math.min(22, 8 + count * 2) : 5;
      const marker = L.circleMarker([region.lat, region.lng], {
        radius,
        color: isSelected ? '#b45309' : count > 0 ? '#1e40af' : '#94a3b8',
        fillColor: isSelected ? '#f59e0b' : count > 0 ? '#2563eb' : '#cbd5e1',
        fillOpacity: count > 0 ? 0.8 : 0.45,
        weight: isSelected ? 3 : 1.5,
      });

      const sampleTitles = list
        .slice(0, 3)
        .map((e) => `<li style="margin-top:2px;">${e.title.replace(/</g, '&lt;')}</li>`)
        .join('');

      marker.bindPopup(
        `<div style="min-width:190px;">
          <strong>${region.name}</strong> (${region.type})<br/>
          <span style="color:#1e40af;font-weight:600;">${count} active physical/hybrid event(s)</span>
          ${sampleTitles ? `<ul style="padding-left:14px;margin:6px 0 0;font-size:12px;">${sampleTitles}</ul>` : ''}
        </div>`,
      );

      marker.on('click', () => {
        onSelectState(region.name);
      });

      marker.addTo(layer);
    }
  }, [regions, stateCounts, selectedState, onSelectState]);

  const topStates = useMemo(
    () =>
      Object.entries(stateCounts)
        .map(([name, list]) => ({ name, count: list.length }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
    [stateCounts],
  );

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-serif text-lg font-bold text-slate-900">
            <MapPin className="h-5 w-5 text-academic-700" />
            All-India Interactive Event Map
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Click any State or Union Territory marker to filter offline &amp; hybrid events. Online events are listed separately without invented coordinates.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {MAP_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                categoryFilter === cat
                  ? 'border-academic-700 bg-academic-700 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {cat}
            </button>
          ))}
          <button
            type="button"
            onClick={onSelectOnline}
            className="inline-flex items-center gap-1 rounded-lg border border-indigo-300 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
          >
            <Globe className="h-3.5 w-3.5" />
            Online Events ({onlineCount})
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-4">
        <div className="lg:col-span-3">
          <div
            ref={mapContainerRef}
            className="h-[380px] w-full overflow-hidden rounded-xl border border-slate-200"
          />
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              State &amp; UT Coverage ({regions.length} Regions)
            </h3>
            {selectedState && (
              <div className="mt-2 flex items-center justify-between rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-950">
                <span>Selected: {selectedState}</span>
                <button type="button" onClick={() => onSelectState('')} className="underline">
                  Clear
                </button>
              </div>
            )}
            <ul className="mt-3 space-y-1.5 text-xs">
              {topStates.length > 0 ? (
                topStates.map((st) => (
                  <li key={st.name}>
                    <button
                      type="button"
                      onClick={() => onSelectState(st.name)}
                      className="flex w-full items-center justify-between rounded-lg bg-white px-2.5 py-1.5 text-left font-medium text-slate-800 shadow-sm hover:bg-academic-50"
                    >
                      <span>{st.name}</span>
                      <span className="rounded-full bg-academic-100 px-2 py-0.5 font-bold text-academic-800">
                        {st.count}
                      </span>
                    </button>
                  </li>
                ))
              ) : (
                <li className="rounded-lg bg-white p-3 text-slate-600">
                  Markers represent all 28 States and 8 Union Territories. Active state counts populate automatically after the first collection cycle.
                </li>
              )}
            </ul>
          </div>

          <div className="mt-4 border-t border-slate-200 pt-3 text-[11px] text-slate-500">
            Map data &copy; OpenStreetMap contributors via Leaflet.
          </div>
        </div>
      </div>
    </section>
  );
};
