import type { Metadata } from "next";
import { StartView } from "@/components/features/start-view";

export const metadata: Metadata = { title: "Start a test" };

export default function Page() {
  return <StartView />;
}
