import { ClaudeModel } from "@/lib/claude";
import { EXAMPLES, isExample, StoredModel } from "@/lib/examples";
import { explain, LetterError, type LetterInput, type LetterModel } from "@/lib/explain";
import { isDate } from "@/lib/dates";
import { RequestLimit } from "@/lib/limit";
import type { Progress } from "@/lib/schema";
import { MAX_BYTES, parseUpload } from "@/lib/upload";

export const maxDuration = 120;

const limit = new RequestLimit(10, 10 * 60_000);

interface Job {
  model: LetterModel;
  input: LetterInput;
  language: string;
  receivedOn: string;
}

async function prepare(request: Request): Promise<Job> {
  // Leaves room for the other form fields around the file.
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES + 100_000) {
    throw new LetterError("This file is over 8 MB. Try a smaller photo.");
  }
  const form = await request.formData().catch(() => {
    throw new LetterError("The upload did not arrive in one piece. Please try again.");
  });
  const example = form.get("example");
  if (example !== null) {
    const receivedOn = form.get("receivedOn");
    if (!isExample(example) || typeof receivedOn !== "string" || !isDate(receivedOn)) throw new LetterError("Unknown example.");
    return { model: new StoredModel(example), input: { kind: "text", text: EXAMPLES[example].text }, language: "en", receivedOn };
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new LetterError("Your own letters need an Anthropic API key on the server. The examples work without one.");
  }
  const visitor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!limit.allow(visitor)) throw new LetterError("That is a lot of letters. Please wait ten minutes.");
  return { model: new ClaudeModel(), ...(await parseUpload(form)) };
}

/** Streams one JSON object per line, so the page can show each step as it happens. */
export function POST(request: Request): Response {
  const encoder = new TextEncoder();
  let stopped = false;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (progress: Progress): void => {
        if (!stopped) controller.enqueue(encoder.encode(`${JSON.stringify(progress)}\n`));
      };
      try {
        const { model, input, language, receivedOn } = await prepare(request);
        for await (const progress of explain(model, input, { language, receivedOn })) {
          if (stopped) return;
          send(progress);
        }
      } catch (error) {
        const known = error instanceof LetterError;
        // The name only. An error from a library could contain parts of the letter.
        if (!known) console.error("letter failed:", error instanceof Error ? error.name : "unknown error");
        send({ type: "error", message: known ? error.message : "Something went wrong on our side. Please try again." });
      }
      if (!stopped) controller.close();
    },
    cancel() {
      stopped = true;
    },
  });
  return new Response(stream, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" },
  });
}
