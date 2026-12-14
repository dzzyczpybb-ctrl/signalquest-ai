import type { Metadata } from "next";
import { LabView } from "@/components/features/lab-view";

export const metadata: Metadata = { title: "Compare tests" };

export default function Page() {
  return <LabView />;
}
