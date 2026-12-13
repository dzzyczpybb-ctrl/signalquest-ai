import type { Metadata } from "next";
import { LabView } from "@/components/features/lab-view";

export const metadata: Metadata = { title: "Experiment Lab" };

export default function Page() {
  return <LabView />;
}
