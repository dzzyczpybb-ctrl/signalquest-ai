"use client";

import { createContext, use } from "react";
import type { WorkspaceAction } from "@/lib/workspace/reducer";
import type { Workspace } from "@/lib/workspace/types";

/**
 * What every workspace screen needs. Screens don't know where data is kept, so
 * the demo and real accounts can share them.
 */
export interface WorkspaceContextValue {
  state: Workspace;
  dispatch: (action: WorkspaceAction) => void;
  /** False while a change is on its way, or if it couldn't be stored. */
  isSaved: boolean;
  /** Start of every link in this workspace, such as /demo/lawn-care. */
  basePath: string;
  /** Shown on every page when the numbers are not a real business's own. */
  dataLabel?: string;
  dataNote?: string;
  /** Offers the step-by-step test setup. The demo only, for now. */
  guided?: boolean;
  /** Puts the workspace back to its starting data. Demo only. */
  reset?: () => void;
}

export const WorkspaceContext = createContext<WorkspaceContextValue | null>(
  null,
);

export function useWorkspace(): WorkspaceContextValue {
  const value = use(WorkspaceContext);
  if (!value) throw new Error("useWorkspace needs a workspace provider");
  return value;
}
