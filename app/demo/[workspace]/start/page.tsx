import type { Metadata } from "next";
import { StartView } from "@/components/features/start-view";
import { ideaLookupIsOn } from "@/lib/ai/search";

export const metadata: Metadata = { title: "Start a test" };

// The demo shows a skeleton until it has read this browser's saved data.
export const instant = false;

export default function Page() {
  return <StartView canLookUp={ideaLookupIsOn()} />;
}
