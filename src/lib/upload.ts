import { isDate } from "./dates";
import { LetterError, type LetterInput, type MediaType } from "./explain";
import { isLanguage, type Language } from "./languages";

export const MAX_BYTES = 8 * 1024 * 1024;

/** Goes by the first bytes of the file. The name and declared type can say anything. */
export function sniff(bytes: Uint8Array): MediaType | null {
  const starts = (...values: number[]): boolean => values.every((value, i) => bytes[i] === value);
  if (starts(0x25, 0x50, 0x44, 0x46)) return "application/pdf";
  if (starts(0xff, 0xd8, 0xff)) return "image/jpeg";
  if (starts(0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (starts(0x52, 0x49, 0x46, 0x46) && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return "image/webp";
  return null;
}

export async function parseUpload(
  form: FormData,
): Promise<{ input: LetterInput; language: Language; receivedOn: string }> {
  const language = form.get("language");
  if (!isLanguage(language)) throw new LetterError("Choose a language.");
  const receivedOn = form.get("receivedOn");
  if (typeof receivedOn !== "string" || !isDate(receivedOn)) throw new LetterError("Enter the day the letter arrived.");

  const file = form.get("file");
  if (file instanceof File && file.size > 0) {
    if (file.size > MAX_BYTES) throw new LetterError("This file is over 8 MB. Try a smaller photo.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const mediaType = sniff(bytes);
    if (!mediaType) throw new LetterError("Use a PDF, JPG, PNG or WebP file.");
    return { input: { kind: "file", mediaType, base64: Buffer.from(bytes).toString("base64") }, language, receivedOn };
  }
  const text = form.get("text");
  if (typeof text === "string" && text.trim()) return { input: { kind: "text", text }, language, receivedOn };
  throw new LetterError("Add a photo, a PDF or the text of the letter.");
}
