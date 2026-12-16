import React, { useState } from 'react';
import { GraduationCap, Menu, PlusCircle, X } from 'lucide-react';
import { NavSection } from '../types';

interface HeaderProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  onOpenSubmit: () => void;
  announcementCount: number;
}

const MENU_ITEMS: { id: NavSection; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'all-events', label: 'All Events' },
  { id: 'workshops', label: 'Workshops' },
  { id: 'conferences', label: 'Conferences' },
  { id: 'fdps', label: 'FDPs' },
  { id: 'seminars', label: 'Seminars' },
  { id: 'research-training', label: 'Research Training' },
  { id: 'announcements', label: 'Latest Announcements' },
  { id: 'calendar', label: 'Calendar' },
  { id: 'about', label: 'About' },
];

export const Header: React.FC<HeaderProps> = ({
  activeSection,
  onNavigate,
  onOpenSubmit,
  announcementCount,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (id: NavSection) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="bg-gradient-to-r from-slate-900 via-academic-800 to-indigo-900 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => handleSelect('home')}
            className="flex items-start gap-3 text-left focus:outline-none"
          >
            <div className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
              <GraduationCap className="h-6 w-6 text-amber-300" />
            </div>
            <div>
              <h1 className="font-serif text-base font-bold tracking-wide sm:text-xl">
                PH.D. SCHOLAR WORKSHOP &amp; CONFERENCE GUIDE
              </h1>
              <p className="mt-0.5 text-xs text-blue-100 sm:text-sm">
                Discover Academic Workshops, Research Conferences, FDPs &amp; Training Programmes Across India.
              </p>
              <p className="mt-0.5 text-[11px] font-medium uppercase tracking-widest text-amber-200/90">
                Discover. Learn. Research. Connect.
              </p>
            </div>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenSubmit}
              className="hidden items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-sm transition hover:bg-amber-300 sm:inline-flex"
            >
              <PlusCircle className="h-4 w-4" />
              Suggest Event
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="inline-flex items-center justify-center rounded-lg p-2 text-white/90 hover:bg-white/10 lg:hidden"
            >
              {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Desktop Navigation */}
      <nav aria-label="Primary navigation" className="hidden border-t border-slate-100 bg-white lg:block">
        <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 py-2 sm:px-6 lg:px-8">
          {MENU_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  active
                    ? 'bg-academic-700 text-white shadow-sm'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950'
                }`}
              >
                {item.label}
                {item.id === 'announcements' && announcementCount > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      active ? 'bg-amber-300 text-slate-950' : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {announcementCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile Navigation */}
      {mobileOpen && (
        <nav aria-label="Mobile navigation" className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
          <div className="grid grid-cols-2 gap-2">
            {MENU_ITEMS.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`rounded-lg px-3 py-2 text-left text-sm font-medium ${
                    active ? 'bg-academic-700 text-white' : 'bg-slate-50 text-slate-800 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenSubmit();
            }}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 py-2.5 text-sm font-semibold text-slate-950"
          >
            <PlusCircle className="h-4 w-4" />
            Suggest an Academic Event
          </button>
        </nav>
      )}
    </header>
  );
};
