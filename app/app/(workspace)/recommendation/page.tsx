import type { Metadata } from "next";
import { RecommendationView } from "@/components/features/recommendation-view";
import { aiIsOn } from "@/lib/ai/settings";

export const metadata: Metadata = { title: "Recommendation" };

export default function Page() {
  return <RecommendationView canExplain={aiIsOn()} />;
}
