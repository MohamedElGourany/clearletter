"use client";

import { useEffect, useRef, useState } from "react";
import type { ExampleId } from "@/lib/examples";
import type { Explanation, Progress } from "@/lib/schema";
import { LetterForm } from "./letter-form";
import { Result } from "./result";

export interface ExampleLink {
  id: ExampleId;
  title: string;
  from: string;
}

const STEPS = {
  reading: "Reading the letter",
  explaining: "Working out what it means",
  checking: "Checking each date and amount against the letter",
  correcting: "Correcting what did not match",
} as const;

type State =
  | { view: "form"; error?: string }
  | { view: "working"; step: keyof typeof STEPS }
  | { view: "result"; explanation: Explanation; isExample: boolean };

/** Yields each line of a streamed response as soon as it is complete. */
async function* readLines(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    const lines = (buffer + decoder.decode(value, { stream: true })).split("\n");
    buffer = lines.pop()!;
    yield* lines;
  }
  if (buffer) yield buffer;
}

export function App({ examples, hasKey }: { examples: ExampleLink[]; hasKey: boolean }) {
  const [state, setState] = useState<State>({ view: "form" });
  const request = useRef<AbortController | null>(null);
  const top = useRef<HTMLElement>(null);

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    if (state.view !== "form") top.current?.focus({ preventScroll: true });
    if (state.view === "result") window.scrollTo({ top: 0 });
  }, [state.view]);

  async function submit(form: FormData) {
    const controller = new AbortController();
    request.current = controller;
    setState({ view: "working", step: form.get("file") instanceof File ? "reading" : "explaining" });
    try {
      const response = await fetch("/api/letters", { method: "POST", body: form, signal: controller.signal });
      if (!response.ok || !response.body) throw new Error();
      let finished = false;
      for await (const line of readLines(response.body)) {
        const progress = JSON.parse(line) as Progress;
        if (progress.type === "step") setState({ view: "working", step: progress.step });
        else {
          finished = true;
          setState(
            progress.type === "error"
              ? { view: "form", error: progress.message }
              : { view: "result", explanation: progress.explanation, isExample: form.has("example") },
          );
        }
      }
      if (!finished) throw new Error();
    } catch {
      if (!controller.signal.aborted) {
        setState({ view: "form", error: "The connection broke off. Please try again." });
      }
    }
  }

  function reset() {
    request.current?.abort();
    setState({ view: "form" });
  }

  return (
    <>
      <header className="band">
        <button type="button" className="brand" onClick={reset}>
          Clearletter
        </button>
      </header>
      <main ref={top} tabIndex={-1}>
        {/* Kept mounted, so an error does not cost people what they typed. */}
        <div hidden={state.view !== "form"}>
          <LetterForm
            examples={examples}
            hasKey={hasKey}
            error={state.view === "form" ? state.error : undefined}
            onSubmit={submit}
          />
        </div>
        {state.view === "working" && (
          <div className="working" role="status">
            <div className="sheet-small" aria-hidden="true">
              <i /><i /><i /><i /><i />
            </div>
            <p>{STEPS[state.step]}</p>
            <button type="button" className="quiet" onClick={reset}>
              Stop
            </button>
          </div>
        )}
        {state.view === "result" && (
          <Result explanation={state.explanation} isExample={state.isExample} onReset={reset} />
        )}
      </main>
    </>
  );
}
