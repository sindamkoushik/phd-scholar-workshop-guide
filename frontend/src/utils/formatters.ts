export function formatDateShort(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Not announced';
  const parsed = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00+05:30` : isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  }).format(parsed);
}

export function formatIstDateTime(isoTimestamp: string | null | undefined): string {
  if (!isoTimestamp) return 'Awaiting first automated collection run';
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return isoTimestamp;
  return `${new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(parsed)} IST`;
}

export function formatDateRange(
  startDate: string | null,
  endDate: string | null,
  endInferred?: boolean,
): string {
  if (!startDate && !endDate) return 'Dates not announced';
  if (startDate && (!endDate || startDate === endDate)) {
    return `${formatDateShort(startDate)}${endInferred ? ' (1-day)' : ''}`;
  }
  return `${formatDateShort(startDate)} – ${formatDateShort(endDate)}`;
}

export function isSafeExternalUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function getStatusBadgeClass(status: string): string {
  const s = status.toLowerCase();
  if (s === 'ongoing') return 'bg-emerald-100 text-emerald-800 border-emerald-200';
  if (s === 'upcoming') return 'bg-blue-50 text-blue-800 border-blue-200';
  if (s.includes('approaching')) return 'bg-amber-100 text-amber-900 border-amber-300';
  if (s.includes('open')) return 'bg-teal-50 text-teal-800 border-teal-200';
  if (s.includes('closed')) return 'bg-rose-50 text-rose-800 border-rose-200';
  return 'bg-slate-100 text-slate-700 border-slate-200';
}

export function getModeBadgeClass(mode: string): string {
  const m = mode.toLowerCase();
  if (m === 'online') return 'bg-indigo-50 text-indigo-800 border-indigo-200';
  if (m === 'hybrid') return 'bg-purple-50 text-purple-800 border-purple-200';
  return 'bg-slate-100 text-slate-800 border-slate-200';
}
