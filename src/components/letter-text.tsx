import type { Span } from "@/lib/schema";

export interface Mark {
  key: string;
  kind: "deadline" | "amount";
  span: Span;
}

/**
 * The letter with its quotes highlighted. Quotes can overlap, so the text is
 * cut at every start and end, and each piece knows all the marks that cover it.
 */
export function LetterText({ text, marks, active }: { text: string; marks: Mark[]; active: string | null }) {
  const cuts = [...new Set([0, text.length, ...marks.flatMap(({ span }) => [span.start, span.end])])].sort((a, b) => a - b);
  return (
    <div className="sheet" dir="auto">
      {cuts.slice(0, -1).map((start, i) => {
        const piece = text.slice(start, cuts[i + 1]);
        const covering = marks.filter(({ span }) => span.start <= start && start < span.end);
        if (covering.length === 0) return piece;
        const keys = covering.map(({ key }) => key);
        const kind = covering.some((mark) => mark.kind === "deadline") ? "deadline" : "amount";
        return (
          <mark key={start} data-keys={keys.join(" ")} className={active && keys.includes(active) ? `${kind} active` : kind}>
            {piece}
          </mark>
        );
      })}
    </div>
  );
}
