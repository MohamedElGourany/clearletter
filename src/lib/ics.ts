import { addDays } from "./dates";

export interface CalendarEvent {
  date: string;
  title: string;
  description: string;
}

const escape = (text: string): string => text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

/** Calendar lines may hold 75 bytes. Longer ones continue on the next line after a space. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  const lines: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 74) {
      lines.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  return [...lines, current].join("\r\n ");
}

/** An all-day event with reminders a week and a day ahead. */
export function toCalendar(event: CalendarEvent, now = new Date(), id: string = crypto.randomUUID()): string {
  const day = (date: string): string => date.replaceAll("-", "");
  const reminder = (days: number): string[] => [
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escape(event.title)}`,
    // Counted from midnight, so this rings at 9 in the morning.
    `TRIGGER:-PT${days * 24 - 9}H`,
    "END:VALARM",
  ];
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Clearletter//EN",
    "BEGIN:VEVENT",
    `UID:${id}@clearletter`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d{3}/g, "")}`,
    `DTSTART;VALUE=DATE:${day(event.date)}`,
    `DTEND;VALUE=DATE:${day(addDays(event.date, 1))}`,
    `SUMMARY:${escape(event.title)}`,
    `DESCRIPTION:${escape(event.description)}`,
    "TRANSP:TRANSPARENT",
    ...reminder(7),
    ...reminder(1),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
