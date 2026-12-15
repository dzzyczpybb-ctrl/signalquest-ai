"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/button";

/** For the home, sign-in and preview pages. The app and demo have their own. */
export default function SiteError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-start justify-center px-6 py-16">
      <title>Something went wrong · SignalQuest AI</title>
      <h1 className="text-title font-semibold">This page didn&apos;t load</h1>
      <p className="mt-2 text-muted">
        Something went wrong on our side. Try again in a moment.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button onClick={retry}>Try again</Button>
        <ButtonLink href="/" variant="secondary">
          Go to the home page
        </ButtonLink>
      </div>
    </main>
  );
}
