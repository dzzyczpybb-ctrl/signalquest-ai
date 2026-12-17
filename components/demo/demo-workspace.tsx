"use client";

import Link from "next/link";
import {
  useCallback,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { AppShell } from "@/components/shell/app-shell";
import { Alert, PageSkeleton } from "@/components/ui/display";
import { WorkspaceContext } from "@/components/workspace/workspace-context";
import { createDemoScans } from "@/lib/demo/scans";
import { createDemoStore, type DemoStore } from "@/lib/demo/store";
import { findDemoWorkspace } from "@/lib/demo/workspaces";
import { activeExperiment } from "@/lib/workspace/selectors";

const stores = new Map<string, DemoStore>();

function browserStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function storeFor(slug: string): DemoStore {
  let store = stores.get(slug);
  if (!store) {
    store = createDemoStore(
      slug,
      findDemoWorkspace(slug)!.seed,
      browserStorage(),
    );
    stores.set(slug, store);
  }
  return store;
}

const scanSources = new Map<string, ReturnType<typeof createDemoScans>>();

function scansFor(slug: string) {
  let scans = scanSources.get(slug);
  if (!scans) {
    scans = createDemoScans(slug, browserStorage(), window.location.origin);
    scanSources.set(slug, scans);
  }
  return scans;
}

/** Runs a demo entirely in the visitor's browser. `slug` must be a known demo. */
export function DemoWorkspaceProvider({
  slug,
  children,
}: {
  slug: string;
  children: ReactNode;
}) {
  const subscribe = useCallback(
    (listener: () => void) => storeFor(slug).subscribe(listener),
    [slug],
  );
  // Null on the server and during hydration, when saved data can't be read yet.
  const snapshot = useSyncExternalStore(
    subscribe,
    () => storeFor(slug).getSnapshot(),
    () => null,
  );
  const demo = findDemoWorkspace(slug)!;
  const basePath = `/demo/${slug}`;

  const value = useMemo(
    () =>
      snapshot && {
        state: snapshot.workspace,
        dispatch: storeFor(slug).dispatch,
        isSaved: snapshot.saved,
        reset: () => {
          storeFor(slug).reset();
          scansFor(slug).clear();
        },
        scans: scansFor(slug),
        basePath,
        dataLabel: demo.dataLabel,
        dataNote: demo.dataNote,
      },
    [snapshot, slug, basePath, demo],
  );
  const active = snapshot && activeExperiment(snapshot.workspace);

  return (
    <AppShell
      basePath={basePath}
      workspace={snapshot?.workspace}
      logHref={
        active?.status === "running"
          ? `${basePath}/experiments/${active.id}/log`
          : undefined
      }
      footer={
        <>
          <p className="text-sm text-muted">Demo workspace</p>
          <p className="font-medium">{demo.title}</p>
          <Link
            href="/demo"
            className="inline-flex min-h-11 items-center text-signal underline-offset-4 hover:underline"
          >
            Switch demo
          </Link>
        </>
      }
    >
      {snapshot && !snapshot.saved && (
        <Alert tone="warning" className="mb-6">
          This browser isn&apos;t saving changes. They&apos;ll be lost when you
          close or reload the page.
        </Alert>
      )}
      {value ? (
        <WorkspaceContext value={value}>{children}</WorkspaceContext>
      ) : (
        <PageSkeleton />
      )}
    </AppShell>
  );
}
