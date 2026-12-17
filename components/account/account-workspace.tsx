"use client";

import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  applyChange,
  latestWorkspace,
  loadFlyer,
  setFlyerContact,
} from "@/app/app/actions";
import { AppShell } from "@/components/shell/app-shell";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/display";
import {
  WorkspaceContext,
  type ScanSource,
} from "@/components/workspace/workspace-context";
import {
  createAccountStore,
  type AccountSnapshot,
  type AccountStore,
} from "@/lib/workspace/account-store";
import { activeExperiment } from "@/lib/workspace/selectors";
import type { Workspace } from "@/lib/workspace/types";
import { loadFresh } from "./load-fresh";
import { SignOutButton } from "./sign-out-button";

const BASE_PATH = "/app";

/** The store for the business on screen, kept while the visitor looks elsewhere. */
let current: { businessId: string; store: AccountStore } | undefined;

function storeFor(initial: Workspace): AccountStore {
  // The server handles many owners at once, so it must never share a store.
  if (typeof window === "undefined")
    return createAccountStore(initial, applyChange);
  if (current?.businessId !== initial.business.id)
    current = {
      businessId: initial.business.id,
      store: createAccountStore(initial, applyChange),
    };
  return current.store;
}

function SaveProblem({
  snapshot: { status, problem },
  onRetry,
}: {
  snapshot: AccountSnapshot;
  onRetry: () => void;
}) {
  // Sticky, so it's seen however far down the page the change was made.
  const place = "sticky top-2 z-30 mb-6 shadow-lg";
  if (status === "unreachable")
    return (
      <Alert tone="error" title="Not saved yet" className={place}>
        <p>
          We can&apos;t reach the server. Keep this page open, then try again.
        </p>
        <Button variant="secondary" className="mt-3" onClick={onRetry}>
          Try again
        </Button>
      </Alert>
    );
  if (status === "signedOut")
    return (
      <Alert tone="error" title="You've been signed out" className={place}>
        <p>Your last change wasn&apos;t saved. Sign in to carry on.</p>
        <Button
          variant="secondary"
          className="mt-3"
          onClick={() => loadFresh("/login")}
        >
          Sign in
        </Button>
      </Alert>
    );
  if (problem)
    return (
      <Alert tone="error" title="Not saved" className={place}>
        {problem}
      </Alert>
    );
  return null;
}

/** Flyers' scan codes live in the database, read and written as the owner. */
const accountScans: ScanSource = {
  isSimulated: false,
  load: loadFlyer,
  saveContact: setFlyerContact,
};

/** Runs the shared screens on a signed-in owner's saved data. */
export function AccountWorkspaceProvider({
  initial,
  children,
}: {
  initial: Workspace;
  children: ReactNode;
}) {
  const [store] = useState(() => storeFor(initial));
  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
  const { workspace, status, problem } = snapshot;
  const hasUnsaved = status !== "saved";

  // Picks up changes made on another device when the owner comes back.
  useEffect(() => {
    async function refresh() {
      if (document.visibilityState !== "visible") return;
      try {
        const latest = await latestWorkspace();
        if (latest?.business.id === store.getSnapshot().workspace.business.id)
          store.refresh(latest);
      } catch {
        // Nothing is lost. The next save reports the problem.
      }
    }
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [store]);

  const canStillSave = status === "saving" || status === "unreachable";
  useEffect(() => {
    if (!canStillSave) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [canStillSave]);

  const value = useMemo(
    () => ({
      state: workspace,
      dispatch: store.dispatch,
      isSaved: !hasUnsaved && problem === null,
      basePath: BASE_PATH,
      scans: accountScans,
    }),
    [workspace, store, hasUnsaved, problem],
  );
  const active = activeExperiment(workspace);

  return (
    <AppShell
      basePath={BASE_PATH}
      workspace={workspace}
      logHref={
        active?.status === "running"
          ? `${BASE_PATH}/experiments/${active.id}/log`
          : undefined
      }
      footer={
        <>
          <p className="font-medium break-words">{workspace.business.name}</p>
          <SignOutButton variant="quiet" className="mt-1 -ml-4" />
        </>
      }
    >
      <SaveProblem snapshot={snapshot} onRetry={store.retry} />
      <WorkspaceContext value={value}>{children}</WorkspaceContext>
    </AppShell>
  );
}
