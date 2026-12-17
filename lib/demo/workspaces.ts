import type { Workspace } from "@/lib/workspace/types";
import { lawnCareSeed } from "./lawn-care";
import { trashCanSeed } from "./trash-can";

export interface DemoWorkspace {
  slug: string;
  title: string;
  summary: string;
  /** Short label shown on every screen. */
  dataLabel: string;
  /** Plain explanation of where the numbers come from. */
  dataNote: string;
  seed: Workspace;
}

export const demoWorkspaces: readonly DemoWorkspace[] = [
  {
    slug: "trash-can-cleaning",
    title: "Trash-can cleaning",
    summary:
      "Start from scratch with three possible tests and no past results.",
    dataLabel: "Illustrative data",
    dataNote:
      "Prices, costs and limits are from the founder's former trash-can business in Greenwood, Tustin, where jobs ran $50 to $100. The customer guesses are assumptions, and there are no real results.",
    seed: trashCanSeed,
  },
  {
    slug: "lawn-care",
    title: "Lawn care",
    summary:
      "See four finished tests, and how their results shape the next estimate.",
    dataLabel: "Simulated data",
    dataNote: "This business, its areas and its results are all simulated.",
    seed: lawnCareSeed,
  },
];

export function findDemoWorkspace(slug: string): DemoWorkspace | undefined {
  return demoWorkspaces.find((workspace) => workspace.slug === slug);
}
