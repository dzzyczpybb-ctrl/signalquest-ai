"use client";

import { useCallback, useEffect, useState } from "react";
import { useWorkspace } from "@/components/workspace/workspace-context";
import type { FlyerLink } from "@/lib/scans/shared";

export type FlyerState =
  | { status: "loading" }
  | { status: "ready"; link: FlyerLink | null }
  | { status: "failed" };

/**
 * A test's scan code and counts. With `create`, a live test that has none gets
 * one. Off where the workspace can't keep scan codes.
 */
export function useFlyer(experimentId: string, create: boolean, isOn = true) {
  const { scans } = useWorkspace();
  const [state, setState] = useState<FlyerState>({ status: "loading" });

  useEffect(() => {
    if (!scans || !isOn) return;
    let isCurrent = true;
    scans.load(experimentId, create).then(
      (link) => isCurrent && setState({ status: "ready", link }),
      () => isCurrent && setState({ status: "failed" }),
    );
    return () => {
      isCurrent = false;
    };
  }, [scans, experimentId, create, isOn]);

  const replace = useCallback((link: FlyerLink | null) => setState({ status: "ready", link }), []);
  return { state: scans && isOn ? state : ({ status: "ready", link: null } as const), replace };
}
