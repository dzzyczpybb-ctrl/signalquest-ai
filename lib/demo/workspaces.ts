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
    dataLabel: "Placeholder data",
    dataNote:
      "These are placeholder assumptions, not results from a real business.",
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
