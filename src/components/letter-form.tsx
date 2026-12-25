"use client";

import { type DragEvent, type FormEvent, useEffect, useId, useRef, useState } from "react";
import { localToday } from "@/lib/dates";
import { LANGUAGES } from "@/lib/languages";
import type { ExampleLink } from "./app";

interface Props {
  examples: ExampleLink[];
  hasKey: boolean;
  error: string | undefined;
  onSubmit: (form: FormData) => void;
}

export function LetterForm({ examples, hasKey, error, onSubmit }: Props) {
  const id = useId();
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState("");
  const [language, setLanguage] = useState("en");
  const [receivedOn, setReceivedOn] = useState("");
  const [dragging, setDragging] = useState(false);
  const alert = useRef<HTMLParagraphElement>(null);

  // Set after loading, because the server does not know the reader's day or language.
  useEffect(() => {
    setReceivedOn(localToday());
    const own = navigator.language.slice(0, 2);
    if (own in LANGUAGES) setLanguage(own);
  }, []);
  useEffect(() => {
    if (error) alert.current?.scrollIntoView({ block: "center" });
  }, [error]);

  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    setFile(event.dataTransfer.files[0] ?? null);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const form = new FormData();
    form.set("language", language);
    form.set("receivedOn", receivedOn);
    if (file) form.set("file", file);
    else form.set("text", text);
    onSubmit(form);
  }

  function openExample(example: ExampleLink) {
    const form = new FormData();
    form.set("example", example.id);
    form.set("receivedOn", localToday());
    onSubmit(form);
  }

  return (
    <div className="start">
      <div className="intro">
        <h1>Understand the letter you just got</h1>
        <p>
          Add an official letter and get it in plain words: what it is about, what to do and by when. Every date and
          amount is checked against the letter.
        </p>
      </div>

      <section className="examples" aria-labelledby={`${id}-examples`}>
        <h2 id={`${id}-examples`}>Try it with an example</h2>
        <ul>
          {examples.map((example) => (
            <li key={example.id}>
              <button type="button" className="envelope" onClick={() => openExample(example)}>
                <span className="window">
                  <strong>{example.title}</strong>
                  <span>{example.from}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <form onSubmit={submit} aria-labelledby={`${id}-own`}>
        <h2 id={`${id}-own`}>Use your own letter</h2>
        {!hasKey && (
          <p className="note">This copy runs without an API key, so only the examples work. The README explains how to add one.</p>
        )}
        {error && (
          <p className="error" role="alert" ref={alert}>
            {error}
          </p>
        )}
        <label
          className={dragging ? "drop over" : "drop"}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={drop}
        >
          <input
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
          <strong>{file ? file.name : "Choose a photo or PDF"}</strong>
          <span>{file ? "Choose another file" : "Or drop it here. Up to 8 MB."}</span>
        </label>
        {file ? (
          <button type="button" className="quiet" onClick={() => setFile(null)}>
            Remove the file
          </button>
        ) : (
          <label className="field">
            Or paste the text
            <textarea rows={5} value={text} onChange={(event) => setText(event.target.value)} />
          </label>
        )}
        <div className="pair">
          <label className="field">
            Explain it in
            <select value={language} onChange={(event) => setLanguage(event.target.value)}>
              {Object.entries(LANGUAGES).map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Day it arrived
            <input type="date" required value={receivedOn} onChange={(event) => setReceivedOn(event.target.value)} />
          </label>
        </div>
        <button type="submit" className="primary" disabled={!hasKey || (!file && !text.trim())}>
          Explain this letter
        </button>
        <p className="small">
          The letter is sent to Anthropic&rsquo;s AI to be read. Clearletter does not keep a copy.
        </p>
      </form>
    </div>
  );
}
