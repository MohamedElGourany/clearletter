import { App } from "@/components/app";
import { EXAMPLES, type ExampleId } from "@/lib/examples";

// The key can change without a rebuild.
export const dynamic = "force-dynamic";

export default function Page() {
  const examples = Object.entries(EXAMPLES).map(([id, { title, from }]) => ({ id: id as ExampleId, title, from }));
  return <App examples={examples} hasKey={Boolean(process.env.ANTHROPIC_API_KEY)} />;
}
