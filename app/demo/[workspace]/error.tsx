"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/button";

export default function DemoError({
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
    <div className="mx-auto max-w-xl py-16">
      <h1 className="text-title font-semibold">This page didn&apos;t load</h1>
      <p className="mt-2 text-muted">
        Your saved changes are still in this browser. Try again, or open another
        demo.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button onClick={retry}>Try again</Button>
        <ButtonLink href="/demo" variant="secondary">
          Choose a demo
        </ButtonLink>
      </div>
    </div>
  );
}
