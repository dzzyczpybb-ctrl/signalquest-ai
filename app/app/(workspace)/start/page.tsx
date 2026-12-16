import type { Metadata } from "next";
import { StartView } from "@/components/features/start-view";
import { ideaLookupIsOn } from "@/lib/ai/search";

export const metadata: Metadata = { title: "Start a test" };

export default function Page() {
  return <StartView canLookUp={ideaLookupIsOn()} />;
}
