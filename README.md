# Clearletter

Add an official letter, as a photo, a PDF or text, and get it in plain words: what it is about, what to do and by when.

Letters about taxes, rent or fines are written for offices, not for people. They are worse in a language you are still learning, and missing the one date that matters can be expensive.

![An explained tax letter, with the quotes behind each date highlighted in the original](docs/result.png)

## What it does

- Explains the letter in ten languages
- Works out deadlines, including "within 30 days of receipt", and adds them to your calendar
- Lists the steps, the amounts and the official words
- Shows where in the letter each date and amount comes from
- **Marks anything the letter does not back up**, instead of hoping the AI got it right

## Try it

You need Node.js 22 or newer. The three example letters work without an API key:

```sh
git clone https://github.com/MohamedElGourany/clearletter
cd clearletter
npm install
npm run dev
```

Open http://localhost:3000. For your own letters, copy `.env.example` to `.env.local` and add an [Anthropic API key](https://platform.claude.com).

The examples are invented letters with stored AI answers. One answer contains a planted mistake, so you can see the checker catch it.

## How it works

```mermaid
flowchart LR
  A[Photo or PDF] --> B[Claude transcribes]
  T[Pasted text] --> C
  B --> C[Claude explains, with a quote for every fact]
  C --> D{Code checks each quote}
  D -->|problems, first time| C
  D -->|ok, or still wrong| E[Result, doubtful facts marked]
```

A language model can misread a letter and still sound certain, so the design splits the work. **The model reads and explains. Plain code decides what to believe.**

1. **Every fact needs a quote.** The [schema](src/lib/schema.ts) has no way to give a date or an amount without the words it came from.
2. **Code checks the quote.** [`verify.ts`](src/lib/verify.ts) looks for it in the letter, allowing for line breaks and quotation marks that change in transcription. Then it reads the date or number out of the quote itself and compares.
3. **The model never does date arithmetic.** It reports "30 days, from receipt". [`dates.ts`](src/lib/dates.ts) does the rest, including short months and weekends.
4. **One retry, with specific feedback.** Failed checks go back to the model once. The second answer is used only if it fixes problems without dropping confirmed facts.

A letter is untrusted input. The model has no tools, so text hidden in a letter has nothing to take over, and the page shows its answers as text, never as HTML.

| Where | What |
| --- | --- |
| [`src/lib/explain.ts`](src/lib/explain.ts) | the steps above, independent of any AI provider |
| [`src/lib/claude.ts`](src/lib/claude.ts) | the Claude calls, with structured output |
| [`src/lib/verify.ts`](src/lib/verify.ts) | the checks |
| [`src/app/api/letters/route.ts`](src/app/api/letters/route.ts) | the upload endpoint, which streams progress |

## Privacy

Letters are sent to Anthropic's API to be read. Clearletter stores nothing: there is no database, and errors are logged without the letter's content.

## Limits

- It helps with reading and is not legal advice.
- The checks cover dates and amounts. The summary and the steps are the model's own words.
- Dates by which an office counts can differ. Public holidays are not considered, and neither are special rules for when a letter counts as received.
- The page's own labels are in English, whichever language the explanation is in.
- There is no accuracy benchmark on real letters yet. The tests run without calling the AI.
- The request limit is kept in memory. Behind several servers it needs a shared store.

## Development

```sh
npm test
npm run typecheck
npm run build
```

Built with Next.js, TypeScript, Zod and the Anthropic SDK. The typeface is [Atkinson Hyperlegible](https://www.brailleinstitute.org/freefont/), made for readers with low vision.

MIT licensed.
