import { describe, expect, it } from "vitest";
import { addMonths, addPeriod, addWorkingDays, findDates, isDate, lastWorkingDay } from "@/lib/dates";
import { toCalendar } from "@/lib/ics";

describe("date arithmetic", () => {
  it("clamps months to their length", () => {
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-11-30", 3)).toBe("2027-02-28");
  });
  it("skips weekends for working days", () => {
    expect(addWorkingDays("2027-01-08", 1)).toBe("2027-01-11");
    expect(addWorkingDays("2027-01-08", 5)).toBe("2027-01-15");
  });
  it("does not move across a clock change", () => {
    expect(addPeriod("2027-03-27", { amount: 1, unit: "weeks" })).toBe("2027-04-03");
  });
  it("steps back to Friday, and leaves weekdays alone", () => {
    expect(lastWorkingDay("2027-01-31")).toBe("2027-01-29");
    expect(lastWorkingDay("2027-02-01")).toBe("2027-02-01");
  });
  it("rejects days that do not exist", () => {
    expect(isDate("2027-02-29")).toBe(false);
    expect(isDate("2028-02-29")).toBe(true);
  });
});

describe("findDates", () => {
  it.each([
    ["le 1er février 2027", "2027-02-01"],
    ["bis 3. März 2027", "2027-03-03"],
    ["entro il 5 giugno 2027", "2027-06-05"],
    ["antes del 5 de agosto de 2027", "2027-08-05"],
    ["on August 5th, 2027", "2027-08-05"],
    ["au plus tard le 15.03.2027", "2027-03-15"],
    ["31.1.27", "2027-01-31"],
    ["15 Eylül 2027", "2027-09-15"],
    ["15 вересня 2027", "2027-09-15"],
    ["2027-03-15", "2027-03-15"],
  ])("%s", (text, date) => expect(findDates(text)).toEqual([date]));

  it("keeps both readings of an ambiguous date", () => {
    expect(findDates("03/04/2027").sort()).toEqual(["2027-03-04", "2027-04-03"]);
  });
  it("is not fooled by other numbers", () => {
    expect(findDates("Ref. 2025-448-17, 079 123 45 67, CHF 40.00")).toEqual([]);
  });
});

describe("toCalendar", () => {
  const ics = toCalendar(
    { date: "2027-01-29", title: "Pay; now, please", description: `Line one\n${"é".repeat(120)}` },
    new Date("2026-12-25T10:00:00Z"),
    "id",
  );
  it("escapes text and ends the all-day event on the next day", () => {
    expect(ics).toContain("SUMMARY:Pay\\; now\\, please\r\n");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270129\r\nDTEND;VALUE=DATE:20270130\r\n");
    expect(ics).toContain("DTSTAMP:20261225T100000Z");
    expect(ics).toContain("TRIGGER:-PT15H");
  });
  it("keeps every line within 75 bytes without losing text", () => {
    for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
    expect(ics.replaceAll("\r\n ", "")).toContain("é".repeat(120));
  });
});
