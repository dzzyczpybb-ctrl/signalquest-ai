import type { Metadata } from "next";
import { HistoryView } from "@/components/features/history-view";

export const metadata: Metadata = { title: "Results" };

export default function Page() {
  return <HistoryView />;
}
