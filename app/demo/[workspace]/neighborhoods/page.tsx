import type { Metadata } from "next";
import { NeighborhoodsView } from "@/components/features/neighborhoods-view";

export const metadata: Metadata = { title: "Neighborhood Explorer" };

// The demo shows a skeleton until it has read this browser's saved data.
export const instant = false;

export default function Page() {
  return <NeighborhoodsView />;
}
