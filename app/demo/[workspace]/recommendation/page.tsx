import type { Metadata } from "next";
import { RecommendationView } from "@/components/features/recommendation-view";

export const metadata: Metadata = { title: "Recommendation" };

// The demo shows a skeleton until it has read this browser's saved data.
export const instant = false;

export default function Page() {
  return <RecommendationView />;
}
