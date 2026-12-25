import { describe, expect, it } from "vitest";
import { EXAMPLES } from "@/lib/examples";
import type { Reading } from "@/lib/schema";
import { findNumbers, findQuote, problems, verify } from "@/lib/verify";

const TEXT = `Lausanne, le 5 janvier 2027

Veuillez payer CHF 1'234.50 dans un délai de 10 jours ouvrables
dès réception, ou contester jus-
qu’au 15 mars 2027.`;

const empty: Reading = {
  sender: "x", subject: "x", summary: "x", letterDate: null,
  deadlines: [], amounts: [], steps: [], terms: [], cautions: [],
};
type Deadline = Reading["deadlines"][number];
const deadline = (d: Partial<Deadline>): Deadline => ({ title: "t", quote: "", date: null, period: null, consequence: null, ...d });
const check = (reading: Partial<Reading>) => verify(TEXT, { ...empty, ...reading }, "2027-01-08", "en");

describe("findQuote", () => {
  it("finds a quote across line breaks, spacing and curly quotes, and points at the original", () => {
    const span = findQuote(TEXT, "ouvrables dès  RÉCEPTION")!;
    expect(TEXT.slice(span.start, span.end)).toBe("ouvrables\ndès réception");
    expect(findQuote(TEXT, "au 15 mars 2027")).not.toBeNull();
    expect(findQuote("l’échéance 😀 fin", "l'échéance 😀")).toEqual({ start: 0, end: 13 });
  });
  it("does not accept a paraphrase or an empty quote", () => {
    expect(findQuote(TEXT, "dans les 10 jours")).toBeNull();
    expect(findQuote(TEXT, "  ")).toBeNull();
  });
});

describe("findNumbers", () => {
  it.each([
    ["CHF 1'234.50", 1234.5],
    ["1 234,50 €", 1234.5],
    ["1.234,50 EUR", 1234.5],
    ["£1,234.50", 1234.5],
    ["EUR 1.000", 1000],
    ["12,5 %", 12.5],
    ["ref 2026 40.00", 40],
  ])("%s", (text, value) => expect(findNumbers(text)).toContain(value));
});

describe("verify", () => {
  it("accepts a stated date and works out the last working day before a weekend", () => {
    const { deadlines } = verify("Pay by 31 January 2027 at the latest.", {
      ...empty, deadlines: [deadline({ quote: "by 31 January 2027", date: "2027-01-31" })],
    }, "2027-01-02", "en");
    expect(deadlines[0]).toMatchObject({ problem: null, due: "2027-01-31", safeDue: "2027-01-29" });
  });

  it("counts a period from the day the letter arrived", () => {
    const { deadlines } = check({
      deadlines: [deadline({
        quote: "dans un délai de 10 jours ouvrables dès réception",
        period: { amount: 10, unit: "working_days", from: "receipt" },
      })],
    });
    expect(deadlines[0]).toMatchObject({ problem: null, due: "2027-01-22" });
  });

  it.each<[string, Partial<Deadline>]>([
    ["a date the quote does not give", { quote: "au 15 mars 2027", date: "2027-03-16" }],
    ["a date that does not exist", { quote: "au 15 mars 2027", date: "2027-02-30" }],
    ["a quote that is not in the letter", { quote: "avant le 15 mars 2027", date: "2027-03-15" }],
    ["the wrong number of days", { quote: "10 jours ouvrables", period: { amount: 30, unit: "working_days", from: "receipt" } }],
    ["the wrong kind of days", { quote: "10 jours ouvrables", period: { amount: 10, unit: "days", from: "receipt" } }],
    ["a period from a letter date nobody confirmed", { quote: "10 jours ouvrables", period: { amount: 10, unit: "working_days", from: "letter_date" } }],
    ["no date at all", { quote: "au 15 mars 2027" }],
  ])("rejects %s", (_name, d) => {
    expect(check({ deadlines: [deadline(d)] }).deadlines[0]!.problem).not.toBeNull();
  });

  it("rejects a wrong amount and drops terms the letter does not use", () => {
    const result = check({
      amounts: [{ label: "a", amount: 1243.5, currency: "CHF", quote: "CHF 1'234.50" }],
      terms: [{ term: "contester", meaning: "object" }, { term: "Sommation", meaning: "warning" }],
    });
    expect(result.amounts[0]!.problem).toMatch(/different amount/);
    expect(result.terms.map((t) => t.term)).toEqual(["contester"]);
  });
});

describe("the example letters", () => {
  it("check out, apart from the one planted mistake", () => {
    const found = Object.entries(EXAMPLES).flatMap(([id, { text, reading }]) =>
      problems(verify(text, reading, "2026-12-16", "en")).map((p) => `${id}: ${p}`),
    );
    expect(found).toHaveLength(1);
    expect(found[0]).toMatch(/^tax: amount "Fee for this warning" 50/);
  });
  it("only define terms that are in the letter", () => {
    for (const { text, reading } of Object.values(EXAMPLES)) {
      expect(verify(text, reading, "2026-12-16", "en").terms).toHaveLength(reading.terms.length);
    }
  });
});
