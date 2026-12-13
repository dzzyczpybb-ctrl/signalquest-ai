import type { Metadata } from "next";
import { Suspense } from "react";
import { ExperimentView } from "@/components/features/experiment-view";
import { PageSkeleton } from "@/components/ui/display";

export const metadata: Metadata = { title: "Experiment plan" };

export default function Page({ params }: PageProps<"/app/experiments/[id]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      {params.then(({ id }) => (
        <ExperimentView id={id} />
      ))}
    </Suspense>
  );
}
