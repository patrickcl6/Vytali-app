import type { Plan, Profile } from '../engine/types';
import { sessionStart } from './time';

const pad = (n: number) => String(n).padStart(2, '0');

function icsDate(d: Date): string {
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
}

function escape(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

export function planToICS(plan: Plan, profile: Profile, fromDate: string): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Vytali//Training Plan//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Vytali training'];
  const stamp = icsDate(new Date());
  for (const w of plan.weeks)
    for (const s of w.sessions) {
      if (s.date < fromDate) continue;
      const start = sessionStart(s, profile);
      const end = new Date(start.getTime() + s.minutes * 60000);
      lines.push(
        'BEGIN:VEVENT',
        `UID:${s.id}@vytali.app`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${icsDate(start)}`,
        `DTEND:${icsDate(end)}`,
        `SUMMARY:${escape(`Vytali · ${s.title}`)}`,
        `DESCRIPTION:${escape([s.description, s.fuel].filter(Boolean).join('\n\n'))}`,
        'BEGIN:VALARM',
        'TRIGGER:-PT30M',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escape(s.title)}`,
        'END:VALARM',
        'END:VEVENT',
      );
    }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
