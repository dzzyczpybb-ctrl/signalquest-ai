import type { Metadata } from "next";
import { HistoryView } from "@/components/features/history-view";

export const metadata: Metadata = { title: "Results & History" };

export default function Page() {
  return <HistoryView />;
}
