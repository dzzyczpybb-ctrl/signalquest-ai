"use client";

import { createContext, use } from "react";
import type { FlyerLink } from "@/lib/scans/shared";
import type { WorkspaceAction } from "@/lib/workspace/reducer";
import type { Workspace } from "@/lib/workspace/types";

/**
 * What every workspace screen needs. Screens don't know where data is kept, so
 * the demo and real accounts can share them.
 */
/** Where a workspace keeps its flyers' scan codes and counts. */
export interface ScanSource {
  /** True in the demos, where scans are made up by pressing a button. */
  isSimulated: boolean;
  /** A test's code and counts. `create` makes a code for a live test. */
  load(experimentId: string, create: boolean): Promise<FlyerLink | null>;
  saveContact(experimentId: string, contact: string): Promise<boolean>;
  /** Demo only: adds one made-up scan for today. */
  simulate?(experimentId: string): Promise<FlyerLink | null>;
}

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
  /** Flyers' scan codes. Missing where they can't be made. */
  scans?: ScanSource;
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
