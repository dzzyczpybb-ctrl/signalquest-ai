import type { Metadata } from "next";
import { Suspense } from "react";
import { LogView } from "@/components/features/log-view";
import { PageSkeleton } from "@/components/ui/display";

export const metadata: Metadata = { title: "Log results" };

// The demo shows a skeleton until it has read this browser's saved data.
export const instant = false;

export default function Page({ params }: PageProps<"/demo/[workspace]/experiments/[id]/log">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      {params.then(({ id }) => (
        <LogView id={id} />
      ))}
    </Suspense>
  );
}
