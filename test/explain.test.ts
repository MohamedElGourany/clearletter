import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/letters/route";
import { ClaudeModel } from "@/lib/claude";
import { EXAMPLES } from "@/lib/examples";
import { explain, type LetterInput, type LetterModel } from "@/lib/explain";
import { RequestLimit } from "@/lib/limit";
import type { Progress, Reading } from "@/lib/schema";
import { sniff } from "@/lib/upload";

const { text, reading: wrong } = EXAMPLES.tax;
const right: Reading = { ...wrong, amounts: [{ ...wrong.amounts[0]!, amount: 40 }, wrong.amounts[1]!] };
const options = { language: "en", receivedOn: "2026-12-16" };

function scripted(...answers: Reading[]): LetterModel & { feedback: string[][] } {
  const feedback: string[][] = [];
  return {
    feedback,
    transcribe: async () => text,
    read: async (_text, _language, previous) => {
      if (previous) feedback.push(previous.feedback);
      return answers.shift()!;
    },
  };
}

async function run(model: LetterModel, input: LetterInput = { kind: "text", text }) {
  const steps: string[] = [];
  for await (const p of explain(model, input, options)) {
    if (p.type === "done") return { steps, explanation: p.explanation };
    if (p.type === "step") steps.push(p.step);
  }
  throw new Error("no result");
}

describe("explain", () => {
  it("asks once more when a fact fails the check, and uses the better answer", async () => {
    const model = scripted(wrong, right);
    const { steps, explanation } = await run(model);
    expect(steps).toEqual(["explaining", "checking", "correcting"]);
    expect(model.feedback[0]![0]).toContain("different amount");
    expect(explanation.amounts.map((a) => a.problem)).toEqual([null, null]);
  });

  it("does not ask again when everything checks out", async () => {
    expect((await run(scripted(right))).steps).toEqual(["explaining", "checking"]);
  });

  it("keeps the first answer when the second only deletes facts", async () => {
    const { explanation } = await run(scripted(wrong, { ...wrong, amounts: [], deadlines: [] }));
    expect(explanation.deadlines).toHaveLength(2);
    expect(explanation.amounts[0]!.problem).not.toBeNull();
  });

  it("reads files first, and refuses text that is too short", async () => {
    const file: LetterInput = { kind: "file", mediaType: "image/png", base64: "" };
    expect((await run(scripted(right), file)).steps[0]).toBe("reading");
    await expect(run(scripted(right), { kind: "text", text: "Hello" })).rejects.toThrow(/too little text/);
  });
});

describe("ClaudeModel", () => {
  /** The real SDK, with only the network replaced. */
  function stubbed(reply: object) {
    const requests: Record<string, any>[] = [];
    const client = new Anthropic({
      apiKey: "test",
      baseURL: "https://api.example",
      maxRetries: 0,
      fetch: async (_url, init) => {
        requests.push(JSON.parse(String(init?.body)));
        return Response.json({ id: "m", type: "message", role: "assistant", model: "m", usage: { input_tokens: 1, output_tokens: 1 }, ...reply });
      },
    });
    return { model: new ClaudeModel(client, "some-model"), requests };
  }

  it("sends the schema and returns the parsed answer", async () => {
    const { model, requests } = stubbed({ stop_reason: "end_turn", content: [{ type: "text", text: JSON.stringify(right) }] });
    expect(await model.read(text, "fr", { reading: wrong, feedback: ["fix the fee"] })).toEqual(right);
    const [request] = requests;
    expect(request!.output_config.format.type).toBe("json_schema");
    expect(JSON.stringify(request!.output_config.format.schema)).not.toMatch(/"oneOf"|"minimum"|"maximum"/);
    expect(request!.messages[0].content).toContain("Français");
    expect(request!.messages[2].content).toContain("fix the fee");
  });

  it("sends a PDF as a document", async () => {
    const { model, requests } = stubbed({ stop_reason: "end_turn", content: [{ type: "text", text: "Dear" }] });
    expect(await model.transcribe({ kind: "file", mediaType: "application/pdf", base64: "JVBERg==" })).toBe("Dear");
    expect(requests[0]!.messages[0].content[0]).toMatchObject({ type: "document", source: { media_type: "application/pdf" } });
  });

  it("does not use an answer that was cut off", async () => {
    const { model } = stubbed({ stop_reason: "max_tokens", content: [{ type: "text", text: "Dear" }] });
    await expect(model.transcribe({ kind: "file", mediaType: "image/png", base64: "" })).rejects.toThrow(/too long/);
  });

  it("says why when the explanation itself was cut off", async () => {
    const half = JSON.stringify(right).slice(0, 200);
    const { model } = stubbed({ stop_reason: "max_tokens", content: [{ type: "text", text: half }] });
    await expect(model.read(text, "en")).rejects.toThrow(/too long/);
  });

  it("does not pass on an answer that does not fit the schema", async () => {
    const { model } = stubbed({ stop_reason: "end_turn", content: [{ type: "text", text: '{"sender": 1}' }] });
    await expect(model.read(text, "en")).rejects.toThrow(/could not be explained/);
  });
});

describe("POST /api/letters", () => {
  async function post(fields: Record<string, string>): Promise<Progress[]> {
    const body = new FormData();
    for (const [name, value] of Object.entries(fields)) body.set(name, value);
    const response = POST(new Request("http://localhost/api/letters", { method: "POST", body }));
    return (await response.text()).trim().split("\n").map((line) => JSON.parse(line) as Progress);
  }

  it("explains an example without an API key and marks the planted mistake", async () => {
    const last = (await post({ example: "tax", receivedOn: "2026-12-16" })).at(-1)!;
    if (last.type !== "done") throw new Error(JSON.stringify(last));
    expect(last.explanation.deadlines[0]).toMatchObject({ due: "2027-01-15", problem: null });
    expect(last.explanation.amounts[0]!.problem).toMatch(/different amount/);
  });

  it("answers bad input with a message for the user", async () => {
    expect(await post({ example: "constructor", receivedOn: "2026-12-16" })).toEqual([{ type: "error", message: "Unknown example." }]);
  });
});

describe("upload checks", () => {
  it("goes by the file's content", () => {
    expect(sniff(new TextEncoder().encode("%PDF-1.7"))).toBe("application/pdf");
    expect(sniff(new TextEncoder().encode("<svg onload=..."))).toBeNull();
  });
  it("limits requests per visitor", () => {
    let now = 0;
    const limit = new RequestLimit(2, 1000, () => now);
    expect([limit.allow("a"), limit.allow("a"), limit.allow("a"), limit.allow("b")]).toEqual([true, true, false, true]);
    now = 1000;
    expect(limit.allow("a")).toBe(true);
  });
});
