import type { Metadata } from "next";
import { LabView } from "@/components/features/lab-view";

export const metadata: Metadata = { title: "Experiment Lab" };

// The demo shows a skeleton until it has read this browser's saved data.
export const instant = false;

export default function Page() {
  return <LabView />;
}
