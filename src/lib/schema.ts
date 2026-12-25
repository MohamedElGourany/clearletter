import { z } from "zod";

/**
 * What the model returns. Every fact carries a quote, and the quote is what
 * makes the fact checkable: see verify.ts.
 */
const quote = z.string().describe("The exact words from the letter that prove this, copied character for character.");

export const readingSchema = z.object({
  sender: z.string().describe("Who sent the letter, as written in it."),
  subject: z.string().describe("What the letter is about, in at most eight plain words."),
  summary: z.string().describe("Two or three short sentences: what is going on and what it means for the reader."),
  letterDate: z
    .object({ date: z.string().describe("YYYY-MM-DD"), quote })
    .nullable()
    .describe("The date printed on the letter, or null."),
  deadlines: z.array(
    z.object({
      title: z.string().describe("What must happen by then, starting with a verb."),
      quote,
      date: z.string().nullable().describe("YYYY-MM-DD if the letter states a date. Otherwise null."),
      period: z
        .object({
          amount: z.number(),
          unit: z.enum(["days", "working_days", "weeks", "months"]),
          from: z.enum(["letter_date", "receipt"]),
        })
        .nullable()
        .describe("Set when the letter gives a period such as 'within 30 days'. Never calculate the date yourself."),
      consequence: z.string().nullable().describe("What the letter says happens if it is missed, or null."),
    }),
  ),
  amounts: z.array(
    z.object({
      label: z.string(),
      amount: z.number(),
      currency: z.string().describe("ISO code, such as EUR or CHF."),
      quote,
    }),
  ),
  steps: z.array(z.string()).describe("What the reader should do, in order. Each is one short instruction."),
  terms: z.array(
    z.object({ term: z.string().describe("Exactly as in the letter."), meaning: z.string() }),
  ).describe("Official words a newcomer would not know."),
  cautions: z.array(z.string()).describe("Signs of a scam or things worth double-checking. Usually empty."),
});

export type Reading = z.infer<typeof readingSchema>;

/** A place in the letter text, so the page can highlight it. */
export interface Span {
  start: number;
  end: number;
}

export interface Checked {
  /** Where the quote stands in the letter, or null if it is not there. */
  span: Span | null;
  /** Why the fact could not be confirmed, or null if it was. */
  problem: string | null;
}

export type CheckedDeadline = Reading["deadlines"][number] & Checked & {
    /** Worked out in code from the date or the period. */
    due: string | null;
    /** The last working day on or before `due`. */
    safeDue: string | null;
  };
export type CheckedAmount = Reading["amounts"][number] & Checked;

export interface Explanation {
  text: string;
  language: string;
  receivedOn: string;
  sender: string;
  subject: string;
  summary: string;
  letterDate: (NonNullable<Reading["letterDate"]> & Checked) | null;
  deadlines: CheckedDeadline[];
  amounts: CheckedAmount[];
  steps: string[];
  terms: Reading["terms"];
  cautions: string[];
}

export type Progress =
  | { type: "step"; step: "reading" | "explaining" | "checking" | "correcting" }
  | { type: "done"; explanation: Explanation }
  | { type: "error"; message: string };
