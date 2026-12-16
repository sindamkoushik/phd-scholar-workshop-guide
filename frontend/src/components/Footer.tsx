import React from 'react';
import { ExternalLink, ShieldCheck } from 'lucide-react';
import { PortalMetadata } from '../types';

interface FooterProps {
  metadata: PortalMetadata | null;
  githubRepo: string;
}

export const Footer: React.FC<FooterProps> = ({ metadata, githubRepo }) => {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-slate-900 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <h3 className="font-serif text-base font-bold text-white">
              PhD Scholar Workshop &amp; Conference Guide
            </h3>
            <p className="mt-1 text-xs font-medium uppercase tracking-widest text-amber-300">
              Discover. Learn. Research. Connect.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              Automated All-India academic discovery platform tracking real workshops, conferences, FDPs, STTPs, seminars, and research training programmes across all 28 States and 8 Union Territories.
            </p>
          </div>

          <div>
            <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-white">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              Coverage &amp; Data Integrity
            </h4>
            <p className="mt-2 text-xs leading-relaxed text-slate-400">
              {metadata?.coverage_notice ||
                'Aggregates publicly accessible academic event announcements from credible Indian institutional, society, and conference sources. No fabricated listings.'}
            </p>
          </div>

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wider text-white">
              Open Automation &amp; Transparency
            </h4>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-400">
              <li>Daily automated collection: 06:17 AM IST (Asia/Kolkata)</li>
              <li>Expired events automatically removed after event end date</li>
              <li>
                <a
                  href={`https://github.com/${githubRepo}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-300 hover:underline"
                >
                  View GitHub Repository &amp; Source Registry <ExternalLink className="h-3 w-3" />
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-slate-800 pt-5 text-center text-[11px] text-slate-500">
          All external registration and brochure links belong to their respective organizing institutions. Always verify final schedules on the official organizer webpage.
        </div>
      </div>
    </footer>
  );
};
