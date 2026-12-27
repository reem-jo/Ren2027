import type { Reminder } from './types.ts';

const esc = (s: string) =>
  s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** RFC 5545 caps a line at 75 bytes; Arabic letters take two each. */
function fold(line: string): string {
  const size = (s: string) => new TextEncoder().encode(s).length;
  let out = '',
    cur = '';
  for (const ch of line) {
    if (size(cur + ch) > 74) {
      out += `${cur}\r\n `;
      cur = '';
    }
    cur += ch;
  }
  return out + cur;
}

/** Daily alarms for the phone's own calendar, in local ("floating") time until the end of 2027. */
export function toIcs(reminders: Reminder[], from: string, showTitles: boolean): string {
  const day = from.replaceAll('-', '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ren 2027//AR', 'CALSCALE:GREGORIAN'];
  for (const r of reminders) {
    const title = esc(showTitles ? r.title : 'Ren 2027');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${esc(r.id)}@ren-2027`,
      `DTSTAMP:${day}T000000Z`,
      `DTSTART:${day}T${r.time.replace(':', '')}00`,
      'DURATION:PT5M',
      'RRULE:FREQ=DAILY;UNTIL=20271231T235959',
      `SUMMARY:${title}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${title}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
