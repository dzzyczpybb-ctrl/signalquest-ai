import type { Metadata } from "next";
import { SettingsView } from "@/components/features/settings-view";

export const metadata: Metadata = { title: "Settings" };

// The demo shows a skeleton until it has read this browser's saved data.
export const instant = false;

export default function Page() {
  return <SettingsView />;
}
