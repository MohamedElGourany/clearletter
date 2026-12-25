"use client";

import { useRef, useState } from "react";
import { localToday } from "@/lib/dates";
import { toCalendar } from "@/lib/ics";
import type { CheckedAmount, CheckedDeadline, Explanation, Span } from "@/lib/schema";
import { LetterText, type Mark } from "./letter-text";

function formatDate(date: string, language: string, style: "full" | "short" = "full"): string {
  return new Intl.DateTimeFormat(language, {
    timeZone: "UTC",
    day: "numeric",
    month: "long",
    ...(style === "full" ? { weekday: "long", year: "numeric" } : {}),
  }).format(new Date(`${date}T00:00:00Z`));
}

function formatAmount({ amount, currency }: CheckedAmount, language: string): string {
  try {
    return new Intl.NumberFormat(language, { style: "currency", currency }).format(amount);
  } catch {
    // The model can return something that is not a currency code.
    return `${amount} ${currency}`;
  }
}

function download(deadline: CheckedDeadline, sender: string, date: string) {
  const description = [deadline.consequence, `From the letter by ${sender}: "${deadline.quote}"`].filter(Boolean).join("\n\n");
  const file = new Blob([toCalendar({ date, title: deadline.title, description })], { type: "text/calendar" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = `${deadline.title.replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 60)}.ics`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function howCounted({ period, date }: CheckedDeadline, language: string, receivedOn: string, letterDate?: string): string | null {
  if (date || !period) return null;
  const unit = { days: "days", working_days: "working days", weeks: "weeks", months: "months" }[period.unit];
  const start = period.from === "receipt" ? receivedOn : letterDate;
  if (!start) return null;
  const from = period.from === "receipt" ? "the day it arrived" : "the date on the letter";
  return `${period.amount} ${unit} from ${from}, ${formatDate(start, language, "short")}`;
}

interface Props {
  explanation: Explanation;
  isExample: boolean;
  onReset: () => void;
}

export function Result({ explanation, isExample, onReset }: Props) {
  const { deadlines, amounts, letterDate, language, receivedOn, sender, steps, terms, cautions } = explanation;
  const [active, setActive] = useState<string | null>(null);
  const [today] = useState(localToday);
  const letter = useRef<HTMLDivElement>(null);
  const cameFrom = useRef<HTMLElement | null>(null);

  function scrollTo(element: Element | null | undefined) {
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    element?.scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
  }

  function show(key: string, from: HTMLElement) {
    setActive(key);
    cameFrom.current = from;
    scrollTo(letter.current?.querySelector(`[data-keys~="${key}"]`));
  }

  function goBack() {
    setActive(null);
    scrollTo(cameFrom.current);
    cameFrom.current?.focus({ preventScroll: true });
  }

  const marks: Mark[] = [
    ...deadlines.map((d, i) => ({ key: `deadline-${i}`, kind: "deadline" as const, span: d.span })),
    ...amounts.map((a, i) => ({ key: `amount-${i}`, kind: "amount" as const, span: a.span })),
  ].filter((mark): mark is Mark => mark.span !== null);

  const proof = (key: string, span: Span | null, problem: string | null) => (
    <>
      {problem && <p className="doubt">Not confirmed. {problem} Check this one yourself.</p>}
      {span && (
        <button type="button" className="quiet" onClick={(event) => show(key, event.currentTarget)}>
          Show in the letter
        </button>
      )}
    </>
  );

  return (
    <div className="result">
      <article className="explanation" lang={language} dir={language === "ar" ? "rtl" : "ltr"}>
        <p className="sender">{sender}</p>
        <h1>{explanation.subject}</h1>
        <p className="summary">{explanation.summary}</p>

        {cautions.length > 0 && (
          <section className="caution">
            <h2>Be careful</h2>
            {cautions.map((caution) => (
              <p key={caution}>{caution}</p>
            ))}
          </section>
        )}

        {deadlines.length > 0 && (
          <section>
            <h2>Dates</h2>
            <ul className="dates">
              {deadlines.map((deadline, i) => {
                const { due, safeDue } = deadline;
                const counted = howCounted(deadline, language, receivedOn, letterDate?.date);
                const passed = due !== null && due < today;
                // Once the Friday is gone, the deadline itself is all that is left.
                const target = safeDue && safeDue >= today ? safeDue : due;
                return (
                  <li key={i} className={deadline.problem ? "unsure" : undefined}>
                    <p className="due">{due ? formatDate(due, language) : "Date unclear"}</p>
                    <h3>{deadline.title}</h3>
                    {counted && due && <p>{counted}.</p>}
                    {passed && <p className="doubt">This date has passed. Contact the sender now and ask what is still possible.</p>}
                    {target && target !== due && (
                      <p>That is a weekend. To be safe, do it by {formatDate(target, language)}.</p>
                    )}
                    {deadline.consequence && <p>If you miss it: {deadline.consequence}</p>}
                    {proof(`deadline-${i}`, deadline.span, deadline.problem)}
                    {target && !passed && !deadline.problem && (
                      <button type="button" className="quiet" onClick={() => download(deadline, sender, target)}>
                        Add to calendar
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {steps.length > 0 && (
          <section>
            <h2>What to do</h2>
            <ol className="steps">
              {steps.map((step) => (
                <li key={step}>
                  <label>
                    <input type="checkbox" />
                    <span>{step}</span>
                  </label>
                </li>
              ))}
            </ol>
          </section>
        )}

        {amounts.length > 0 && (
          <section>
            <h2>Money</h2>
            <ul className="amounts">
              {amounts.map((amount, i) => (
                <li key={i} className={amount.problem ? "unsure" : undefined}>
                  <span>{amount.label}</span>
                  <strong>{formatAmount(amount, language)}</strong>
                  <div>{proof(`amount-${i}`, amount.span, amount.problem)}</div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {terms.length > 0 && (
          <section>
            <h2>Words in this letter</h2>
            <dl>
              {terms.map(({ term, meaning }) => (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>{meaning}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        <footer dir="ltr" lang="en">
          {isExample && (
            <p>
              An invented letter with a stored AI answer, opened as if it arrived today. The checks and dates are live. The tax
              example contains one planted mistake.
            </p>
          )}
          <p>This is help with reading, not legal advice. If a lot depends on it, ask the sender or an advice service.</p>
          <button type="button" className="primary" onClick={onReset}>
            Open another letter
          </button>
        </footer>
      </article>

      <aside aria-label="The letter" ref={letter}>
        <LetterText text={explanation.text} marks={marks} active={active} />
        {active && (
          <button type="button" className="primary back" onClick={goBack}>
            Back to the explanation
          </button>
        )}
      </aside>
    </div>
  );
}
