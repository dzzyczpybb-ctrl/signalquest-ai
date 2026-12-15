import type { Metadata } from "next";
import { Suspense } from "react";
import { ExperimentView } from "@/components/features/experiment-view";
import { aiIsOn } from "@/lib/ai/settings";
import { PageSkeleton } from "@/components/ui/display";

export const metadata: Metadata = { title: "Experiment plan" };

// The demo shows a skeleton until it has read this browser's saved data.
export const instant = false;

export default function Page({ params }: PageProps<"/demo/[workspace]/experiments/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      {params.then(({ id }) => (
        <ExperimentView id={id} canWrite={aiIsOn()} />
      ))}
    </Suspense>
  );
}
