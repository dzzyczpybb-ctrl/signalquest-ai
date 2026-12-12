import type { Metadata } from "next";
import { DashboardView } from "@/components/features/dashboard-view";

export const metadata: Metadata = { title: "Dashboard" };

// The demo shows a skeleton until it has read this browser's saved data.
export const instant = false;

export default function Page() {
  return <DashboardView />;
}
