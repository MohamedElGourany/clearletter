/** Dates here are plain "YYYY-MM-DD" days with no time zone, so nothing can slip by an hour. */

const DAY = 86_400_000;

function toTime(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}
const fromTime = (time: number): string => new Date(time).toISOString().slice(0, 10);

export function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = toTime(value);
  return !Number.isNaN(time) && fromTime(time) === value;
}

/** Today where the reader is, which can differ from today in UTC. */
export function localToday(now = new Date()): string {
  return fromTime(now.getTime() - now.getTimezoneOffset() * 60_000);
}

const isWeekend = (time: number): boolean => [0, 6].includes(new Date(time).getUTCDay());

export function addDays(date: string, days: number): string {
  return fromTime(toTime(date) + days * DAY);
}

/** 31 January plus one month is 28 or 29 February, not 3 March. */
export function addMonths(date: string, months: number): string {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  const lastDay = new Date(Date.UTC(year, month - 1 + months + 1, 0)).getUTCDate();
  return fromTime(Date.UTC(year, month - 1 + months, Math.min(day, lastDay)));
}

export function addWorkingDays(date: string, days: number): string {
  let time = toTime(date);
  for (let left = days; left > 0; ) {
    time += DAY;
    if (!isWeekend(time)) left--;
  }
  return fromTime(time);
}

export interface Period {
  amount: number;
  unit: "days" | "working_days" | "weeks" | "months";
}

export function addPeriod(date: string, { amount, unit }: Period): string {
  switch (unit) {
    case "days":
      return addDays(date, amount);
    case "weeks":
      return addDays(date, amount * 7);
    case "months":
      return addMonths(date, amount);
    case "working_days":
      return addWorkingDays(date, amount);
  }
}

/** Offices treat a weekend deadline differently, so the safe answer is the Friday before. */
export function lastWorkingDay(date: string): string {
  let time = toTime(date);
  while (isWeekend(time)) time -= DAY;
  return fromTime(time);
}

const LOCALES = ["en", "fr", "de", "de-AT", "it", "es", "pt", "sq", "tr", "uk", "ar", "nl", "pl", "ro", "hr"];

const bare = (text: string): string => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/**
 * Month names from the runtime's own language data, in the form used after a
 * day number. Two languages can use one name for different months, so each name
 * maps to every month it can mean.
 */
const MONTHS: ReadonlyMap<string, ReadonlySet<number>> = (() => {
  const months = new Map<string, Set<number>>();
  for (const locale of LOCALES) {
    for (const style of ["long", "short"] as const) {
      const format = new Intl.DateTimeFormat(locale, { day: "numeric", month: style, timeZone: "UTC" });
      for (let month = 1; month <= 12; month++) {
        const parts = format.formatToParts(Date.UTC(2026, month - 1, 15));
        const name = bare(parts.find((part) => part.type === "month")!.value).replace(/\.$/, "");
        if (!/^\p{L}+$/u.test(name)) continue;
        months.set(name, (months.get(name) ?? new Set()).add(month));
      }
    }
  }
  return months;
})();

/**
 * Every date written in a piece of text. An all-number date such as 03/04/2027
 * gives both readings, because the letter alone does not settle which is meant.
 */
export function findDates(text: string): string[] {
  const found = new Set<string>();
  const add = (year: number, month: number, day: number): void => {
    const full = year < 100 ? 2000 + year : year;
    const date = `${full}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    if (isDate(date)) found.add(date);
  };
  const lower = bare(text);
  for (const m of lower.matchAll(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/g)) add(+m[1]!, +m[2]!, +m[3]!);
  for (const m of lower.matchAll(/(?<!\d)(\d{1,2})\s?[./-]\s?(\d{1,2})\s?[./-]\s?(\d{4}|\d{2})(?!\d)/g)) {
    add(+m[3]!, +m[2]!, +m[1]!);
    if (!m[0].includes(".")) add(+m[3]!, +m[1]!, +m[2]!);
  }
  for (const m of lower.matchAll(/(\d{1,2})(?:er|st|nd|rd|th|º|\.)?\s+(?:de\s+|of\s+)?(\p{L}+)\.?,?\s+(?:de\s+)?(\d{4})/gu)) {
    for (const month of MONTHS.get(m[2]!) ?? []) add(+m[3]!, month, +m[1]!);
  }
  for (const m of lower.matchAll(/(\p{L}+)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/gu)) {
    for (const month of MONTHS.get(m[1]!) ?? []) add(+m[3]!, month, +m[2]!);
  }
  return [...found];
}
