import type { Metadata } from "next";
import { NeighborhoodsView } from "@/components/features/neighborhoods-view";

export const metadata: Metadata = { title: "Neighborhood Explorer" };

export default function Page() {
  return <NeighborhoodsView />;
}
