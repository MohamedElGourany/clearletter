import type { Explanation, Progress, Reading } from "./schema";
import { problems, verify } from "./verify";

export type MediaType = "application/pdf" | "image/jpeg" | "image/png" | "image/webp";
export type LetterInput = { kind: "text"; text: string } | { kind: "file"; mediaType: MediaType; base64: string };

export interface LetterModel {
  /** Turns a scan or photo into text. */
  transcribe(file: Extract<LetterInput, { kind: "file" }>): Promise<string>;
  /** Pulls out the facts. `feedback` lists what was wrong with the previous attempt. */
  read(text: string, language: string, previous?: { reading: Reading; feedback: string[] }): Promise<Reading>;
}

/** An error whose message is meant for the person using the app. */
export class LetterError extends Error {}

const MAX_CHARS = 60_000;

/** Reads a letter, checks the result against it, and lets the model correct itself once. */
export async function* explain(
  model: LetterModel,
  input: LetterInput,
  options: { language: string; receivedOn: string },
): AsyncGenerator<Progress> {
  let text: string;
  if (input.kind === "text") text = input.text;
  else {
    yield { type: "step", step: "reading" };
    text = await model.transcribe(input);
  }
  text = text.replace(/\r\n?/g, "\n").trim();
  if (text.length < 40) throw new LetterError("There is too little text to read. Try a sharper photo of the whole page.");
  if (text.length > MAX_CHARS) throw new LetterError("This letter is too long. Try only the pages that matter.");

  const checkedReading = (reading: Reading): Explanation => verify(text, reading, options.receivedOn, options.language);

  yield { type: "step", step: "explaining" };
  const reading = await model.read(text, options.language);
  yield { type: "step", step: "checking" };
  let best = checkedReading(reading);

  const feedback = problems(best);
  if (feedback.length > 0) {
    yield { type: "step", step: "correcting" };
    try {
      const second = checkedReading(await model.read(text, options.language, { reading, feedback }));
      // Dropping every doubtful fact would also "fix" the problems, so the second answer must keep as many confirmed ones.
      if (problems(second).length < feedback.length && confirmed(second) >= confirmed(best)) best = second;
    } catch {
      // The first answer still stands, with its doubtful facts marked.
    }
  }
  yield { type: "done", explanation: best };
}

const confirmed = ({ deadlines, amounts }: Explanation): number =>
  [...deadlines, ...amounts].filter((fact) => !fact.problem).length;
