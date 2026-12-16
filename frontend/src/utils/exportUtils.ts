import { EventRecord } from '../types';

function escapeCsvCell(value: string | null | undefined): string {
  const s = (value ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

export function downloadEventsCsv(events: EventRecord[], filename = 'india-academic-events.csv'): void {
  const headers = [
    'Event ID',
    'Title',
    'Category',
    'Subject',
    'Organizer',
    'Organizer Type',
    'City',
    'State',
    'Mode',
    'Start Date',
    'End Date',
    'Registration Deadline',
    'Paper Submission Deadline',
    'Registration Fee',
    'Event Status',
    'Registration Status',
    'Registration Link',
    'Brochure URL',
    'Source URL',
  ];

  const rows = events.map((ev) => [
    ev.event_id,
    ev.title,
    ev.category,
    ev.subject,
    ev.organizer,
    ev.organizer_type,
    ev.city,
    ev.state,
    ev.mode,
    ev.start_date || 'Not announced',
    ev.end_date || 'Not announced',
    ev.registration_deadline || 'Not announced',
    ev.paper_submission_deadline || 'Not announced',
    ev.registration_fee,
    ev.event_status,
    ev.registration_status,
    ev.registration_url || '',
    ev.brochure_url || '',
    ev.source_url,
  ]);

  const csvContent = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ].join('\r\n');

  triggerDownload(csvContent, filename, 'text/csv;charset=utf-8;');
}

function formatIcsDate(isoDate: string): string {
  return isoDate.replace(/-/g, '');
}

function nextDayIcs(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10).replace(/-/g, '');
}

function escapeIcsText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

export function downloadEventsIcs(events: EventRecord[], filename = 'india-academic-events.ics'): void {
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//PhD Scholar Workshop & Conference Guide//India Academic Calendar//EN',
    'CALSCALE:GREGORIAN',
    'X-WR-TIMEZONE:Asia/Kolkata',
  ];

  for (const ev of events) {
    if (!ev.start_date) continue;
    const dtStart = formatIcsDate(ev.start_date);
    const dtEnd = nextDayIcs(ev.end_date || ev.start_date);
    const location = ev.mode === 'Online' ? 'Online' : `${ev.venue !== 'Not announced' ? ev.venue + ', ' : ''}${ev.city}, ${ev.state}`;
    const descParts = [
      `Organizer: ${ev.organizer}`,
      `Category: ${ev.category} | Subject: ${ev.subject}`,
      `Mode: ${ev.mode} | Fee: ${ev.registration_fee}`,
      ev.registration_deadline ? `Registration Deadline: ${ev.registration_deadline}` : '',
      ev.paper_submission_deadline ? `Paper Submission Deadline: ${ev.paper_submission_deadline}` : '',
      ev.registration_url ? `Register: ${ev.registration_url}` : '',
      `Source: ${ev.source_url}`,
    ].filter(Boolean);

    lines.push(
      'BEGIN:VEVENT',
      `UID:${ev.event_id}@phd-scholar-workshop-guide`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;VALUE=DATE:${dtStart}`,
      `DTEND;VALUE=DATE:${dtEnd}`,
      `SUMMARY:${escapeIcsText(ev.title)}`,
      `LOCATION:${escapeIcsText(location)}`,
      `DESCRIPTION:${escapeIcsText(descParts.join('\n'))}`,
      `URL:${ev.event_website || ev.source_url}`,
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  triggerDownload(lines.join('\r\n'), filename, 'text/calendar;charset=utf-8;');
}

function triggerDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
