import type { Metadata } from "next";
import { Suspense } from "react";
import { LogView } from "@/components/features/log-view";
import { PageSkeleton } from "@/components/ui/display";

export const metadata: Metadata = { title: "Log results" };

export default function Page({ params }: PageProps<"/app/experiments/[id]/log">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      {params.then(({ id }) => (
        <LogView id={id} />
      ))}
    </Suspense>
  );
}
