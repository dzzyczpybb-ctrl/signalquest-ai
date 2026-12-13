import type { Metadata } from "next";
import { RecommendationView } from "@/components/features/recommendation-view";

export const metadata: Metadata = { title: "Recommendation" };

export default function Page() {
  return <RecommendationView />;
}
