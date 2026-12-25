import { addPeriod, findDates, isDate, lastWorkingDay } from "./dates";
import type { Checked, CheckedDeadline, Explanation, Reading, Span } from "./schema";

/**
 * The part of Clearletter that does not trust the model.
 *
 * A model can misread a letter and still sound sure. So each date and amount
 * must come with a quote, and this file checks two things in plain code: that
 * the quote is in the letter, and that the quote says what the model claims.
 */

/** Characters that scans and models write differently for the same thing. */
const SAME: Record<string, string> = {
  "\u2018": "'", "\u2019": "'", "\u201A": "'", "\u02BC": "'",
  "\u201C": '"', "\u201D": '"', "\u201E": '"', "\u00AB": '"', "\u00BB": '"',
  "\u2010": "-", "\u2011": "-", "\u2012": "-", "\u2013": "-", "\u2014": "-",
};

/** Lowercase letters and digits with the noise removed, plus where each came from. */
function simplify(text: string): { plain: string; origin: number[] } {
  let plain = "";
  const origin: number[] = [];
  let index = 0;
  for (const char of text) {
    // Spacing and line breaks move when a letter is transcribed, so they are ignored.
    if (!/\s|\u00AD/u.test(char)) {
      for (const unit of (SAME[char] ?? char.normalize("NFKC")).toLowerCase()) {
        plain += unit;
        for (let i = 0; i < unit.length; i++) origin.push(index);
      }
    }
    index += char.length;
  }
  return { plain, origin };
}

export function findQuote(text: string, quote: string): Span | null {
  const letter = simplify(text);
  const needle = simplify(quote).plain;
  if (needle === "") return null;
  const at = letter.plain.indexOf(needle);
  if (at === -1) return null;
  const last = letter.origin[at + needle.length - 1]!;
  return { start: letter.origin[at]!, end: last + (text.codePointAt(last)! > 0xffff ? 2 : 1) };
}

/** Reads 1'234.50, 1 234,50, 1.234,50 and 1,234.50 as the same number. */
export function findNumbers(text: string): number[] {
  const matches = text.match(/\d(?:[\d.,'\u2019\u00A0\u202F ]*\d)?/g) ?? [];
  return matches.flatMap((raw) => {
    const compact = raw.replace(/['\u2019\u00A0\u202F ]/g, "");
    const decimal = /[.,](\d{1,2})$/.exec(compact);
    const whole = (decimal ? compact.slice(0, decimal.index) : compact).replace(/[.,]/g, "");
    const joined = Number(decimal ? `${whole}.${decimal[1]}` : whole);
    // "2026 40.00" may be two numbers side by side, so the parts count too.
    const parts = raw.includes(" ") ? raw.split(/ +/).flatMap(findNumbers) : [];
    return [joined, ...parts];
  });
}

type Unit = NonNullable<Reading["deadlines"][number]["period"]>["unit"];

const UNIT_WORDS: [Unit, RegExp][] = [
  // Working days first: "working days" also contains "days".
  ["working_days", /working|business|ouvr|arbeitstag|werktag|lavorativ|h[aá]bil|[uú]te/i],
  ["days", /day|jour|tage|giorn|d[ií]as?\b/i],
  ["weeks", /week|semaine|woche|settiman|seman/i],
  ["months", /month|mois|monat|mes[ei]/i],
];

/** Null when the words name no unit this list knows, such as in a language it does not cover. */
const unitIn = (quote: string): Unit | null => UNIT_WORDS.find(([, words]) => words.test(quote))?.[0] ?? null;

function check(text: string, quote: string, claim: () => string | null): Checked {
  const span = findQuote(text, quote);
  if (!span) return { span: null, problem: "These words are not in the letter." };
  return { span, problem: claim() };
}

export function verify(text: string, reading: Reading, receivedOn: string, language: string): Explanation {
  const states = (quote: string, date: string): string | null =>
    isDate(date) && findDates(quote).includes(date) ? null : "The quoted words do not give this date.";

  const letterDate = reading.letterDate && {
    ...reading.letterDate,
    ...check(text, reading.letterDate.quote, () => states(reading.letterDate!.quote, reading.letterDate!.date)),
  };

  const deadlines = reading.deadlines.map((deadline): CheckedDeadline => {
    const { quote, date, period } = deadline;
    let due: string | null = null;
    const checked = check(text, quote, () => {
      if (date) {
        due = isDate(date) ? date : null;
        return states(quote, date);
      }
      if (!period) return "The letter gives no date or period for this.";
      const numbers = findNumbers(quote);
      if (numbers.length > 0 && !numbers.includes(period.amount)) return "The quoted words give a different period.";
      if ((unitIn(quote) ?? period.unit) !== period.unit) return "The quoted words give a different kind of period.";
      if (!Number.isInteger(period.amount) || period.amount < 0 || period.amount > 3660) return "This period makes no sense.";
      if (period.from === "receipt") {
        due = addPeriod(receivedOn, period);
        return null;
      }
      if (!letterDate || letterDate.problem) return "The period starts on the letter's date, which could not be confirmed.";
      due = addPeriod(letterDate.date, period);
      return null;
    });
    return { ...deadline, ...checked, due, safeDue: due && lastWorkingDay(due) };
  });

  const amounts = reading.amounts.map((amount) => ({
    ...amount,
    ...check(text, amount.quote, () =>
      findNumbers(amount.quote).includes(amount.amount) ? null : "The quoted words give a different amount.",
    ),
  }));

  return {
    text,
    language,
    receivedOn,
    sender: reading.sender,
    subject: reading.subject,
    summary: reading.summary,
    letterDate,
    deadlines: deadlines.toSorted((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999")),
    amounts,
    steps: reading.steps,
    // A definition of a word that is not in the letter helps nobody.
    terms: reading.terms.filter(({ term }) => findQuote(text, term)),
    cautions: reading.cautions,
  };
}

/** The unconfirmed facts, worded as feedback for a second attempt. */
export function problems(explanation: Explanation): string[] {
  const { letterDate, deadlines, amounts } = explanation;
  return [
    ...(letterDate?.problem ? [`letterDate "${letterDate.quote}": ${letterDate.problem}`] : []),
    ...deadlines.filter((d) => d.problem).map((d) => `deadline "${d.title}", quote "${d.quote}": ${d.problem}`),
    ...amounts.filter((a) => a.problem).map((a) => `amount "${a.label}" ${a.amount}, quote "${a.quote}": ${a.problem}`),
  ];
}
