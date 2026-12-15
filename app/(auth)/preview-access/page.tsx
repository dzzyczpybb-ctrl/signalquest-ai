import type { Metadata } from "next";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/fields";
import { GATE_ENTER_PATH } from "@/lib/security/preview-gate";

export const metadata: Metadata = { title: "Private preview" };

// A Map, so an address like ?problem=__proto__ finds nothing instead of a
// built-in value that would break the page.
const PROBLEMS = new Map([
  ["code", "That code isn't right. Check it and try again."],
  ["limit", "Too many tries. Wait 15 minutes, then try again."],
]);

export default function Page({ searchParams }: PageProps<"/preview-access">) {
  return (
    <>
      <h1 className="text-title font-semibold">Private preview</h1>
      <p className="mt-2 mb-6 text-muted">
        SignalQuest AI isn&apos;t open to the public yet. Enter the access code
        you were given.
      </p>
      <Suspense fallback={<CodeForm />}>
        {searchParams.then(({ problem }) => (
          <CodeForm error={PROBLEMS.get(String(problem))} />
        ))}
      </Suspense>
    </>
  );
}

/** A normal form, so it works before any script has loaded. */
function CodeForm({ error }: { error?: string }) {
  return (
    <form action={GATE_ENTER_PATH} method="post" className="space-y-4">
      <TextField
        label="Access code"
        name="code"
        type="password"
        autoComplete="off"
        required
        error={error}
      />
      <Button type="submit" className="w-full">
        Continue
      </Button>
    </form>
  );
}
