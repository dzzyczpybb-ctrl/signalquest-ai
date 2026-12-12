import type { Metadata } from "next";
import { HistoryView } from "@/components/features/history-view";

export const metadata: Metadata = { title: "Results & History" };

// The demo shows a skeleton until it has read this browser's saved data.
export const instant = false;

export default function Page() {
  return <HistoryView />;
}
