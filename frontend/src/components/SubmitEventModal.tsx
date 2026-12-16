import React, { useState } from 'react';
import { ExternalLink, ShieldAlert, X } from 'lucide-react';

interface SubmitEventModalProps {
  open: boolean;
  onClose: () => void;
  githubRepo: string;
}

export const SubmitEventModal: React.FC<SubmitEventModalProps> = ({ open, onClose, githubRepo }) => {
  const [title, setTitle] = useState('');
  const [organizer, setOrganizer] = useState('');
  const [website, setWebsite] = useState('');
  const [dates, setDates] = useState('');
  const [location, setLocation] = useState('');
  const [regLink, setRegLink] = useState('');
  const [brochure, setBrochure] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const issueTitle = `[Event Submission] ${title.trim()}`;
    const body = [
      '### Submitted Academic Event (Verification Queue)',
      `- **Event Title:** ${title}`,
      `- **Organizer:** ${organizer}`,
      `- **Official Event Website:** ${website}`,
      `- **Event Dates (IST):** ${dates}`,
      `- **Location / Mode:** ${location}`,
      `- **Registration Link:** ${regLink || 'Not provided'}`,
      `- **Brochure URL:** ${brochure || 'Not provided'}`,
      '',
      '_Submitted via PhD Scholar Workshop & Conference Guide portal. Requires official source verification before publication._',
    ].join('\n');

    const url = `https://github.com/${githubRepo}/issues/new?labels=event-submission,needs-verification&title=${encodeURIComponent(
      issueTitle,
    )}&body=${encodeURIComponent(body)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 className="font-serif text-lg font-bold text-slate-900">Suggest an Academic Event</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Submissions enter a GitHub Issues verification queue and are never published unverified.
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Please provide the official institutional or society webpage URL. Only verified real events are added to the public portal.
          </span>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3 text-xs">
          <div>
            <label className="font-semibold text-slate-700">Event Title *</label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., National Workshop on AI & Research Methodology"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-academic-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-700">Organizing Institution / Society *</label>
            <input
              required
              value={organizer}
              onChange={(e) => setOrganizer(e.target.value)}
              placeholder="e.g., NIT Warangal / IEEE India Council"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-academic-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-700">Official Event Website URL *</label>
            <input
              required
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-academic-600 focus:outline-none"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="font-semibold text-slate-700">Event Dates *</label>
              <input
                required
                value={dates}
                onChange={(e) => setDates(e.target.value)}
                placeholder="e.g., 15-17 March 2027"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-academic-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-700">City, State / Mode *</label>
              <input
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Hyderabad, Telangana"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-academic-600 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="font-semibold text-slate-700">Official Registration Link (optional)</label>
            <input
              type="url"
              value={regLink}
              onChange={(e) => setRegLink(e.target.value)}
              placeholder="https://..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-academic-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-700">Official Brochure PDF URL (optional)</label>
            <input
              type="url"
              value={brochure}
              onChange={(e) => setBrochure(e.target.value)}
              placeholder="https://..."
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-academic-600 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-academic-700 px-4 py-2 text-xs font-semibold text-white hover:bg-academic-800"
            >
              Submit to Verification Queue <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
