import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { findDemoWorkspace } from "@/lib/demo/workspaces";
import { createAccountStore } from "@/lib/workspace/account-store";
import type { ChangeOutcome } from "@/lib/workspace/changes";
import type { WorkspaceAction } from "@/lib/workspace/reducer";
import type { Workspace } from "@/lib/workspace/types";

const initial: Workspace = findDemoWorkspace("lawn-care")!.seed;

const rename = (name: string): WorkspaceAction => ({
  type: "saveBusiness",
  business: { ...initial.business, name },
});
const lab = (marketingSpendCents: number): WorkspaceAction => ({
  type: "setCandidates",
  candidates: initial.candidates
    .slice(0, 1)
    .map((candidate) => ({ ...candidate, marketingSpendCents })),
});

/** A server whose answers the test controls, one at a time. */
function fakeServer() {
  const sent: WorkspaceAction[] = [];
  const waiting: {
    answer: (outcome: ChangeOutcome) => void;
    fail: () => void;
  }[] = [];
  return {
    sent,
    send: (action: WorkspaceAction) => {
      sent.push(action);
      return new Promise<ChangeOutcome>((resolve, reject) =>
        waiting.push({ answer: resolve, fail: () => reject(new Error("offline")) }),
      );
    },
    async answer(outcome: ChangeOutcome = { status: "saved" }) {
      waiting.shift()!.answer(outcome);
      await vi.advanceTimersByTimeAsync(0);
    },
    async fail() {
      waiting.shift()!.fail();
      await vi.advanceTimersByTimeAsync(0);
    },
  };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe("account store", () => {
  it("shows a change at once, but calls it saved only when the server agrees", async () => {
    const server = fakeServer();
    const store = createAccountStore(initial, server.send);
    store.dispatch(rename("New name"));
    expect(store.getSnapshot()).toMatchObject({ status: "saving" });
    expect(store.getSnapshot().workspace.business.name).toBe("New name");
    await server.answer();
    expect(store.getSnapshot().status).toBe("saved");
  });

  it("sends changes one at a time, in order", async () => {
    const server = fakeServer();
    const store = createAccountStore(initial, server.send);
    store.dispatch(rename("One"));
    store.dispatch(rename("Two"));
    expect(server.sent).toEqual([rename("One")]);
    await server.answer();
    expect(server.sent).toEqual([rename("One"), rename("Two")]);
    expect(store.getSnapshot().status).toBe("saving");
    await server.answer();
    expect(store.getSnapshot().status).toBe("saved");
  });

  it("waits for a pause in typing, then sends only the latest", async () => {
    const server = fakeServer();
    const store = createAccountStore(initial, server.send);
    store.dispatch(lab(1));
    store.dispatch(lab(12));
    store.dispatch(lab(123));
    expect(server.sent).toEqual([]);
    expect(store.getSnapshot().status).toBe("saving");
    await vi.advanceTimersByTimeAsync(600);
    expect(server.sent).toEqual([lab(123)]);
  });

  it("sends waiting lab entries before anything that depends on them", async () => {
    const server = fakeServer();
    const store = createAccountStore(initial, server.send);
    store.dispatch(lab(1));
    const compare: WorkspaceAction = { type: "compare", at: "2026-12-13T00:00:00Z" };
    store.dispatch(compare);
    await server.answer();
    expect(server.sent).toEqual([lab(1), compare]);
  });

  it("doesn't lose typing that happens while an earlier version is being sent", async () => {
    const server = fakeServer();
    const store = createAccountStore(initial, server.send);
    store.dispatch(lab(1));
    await vi.advanceTimersByTimeAsync(600);
    store.dispatch(lab(2));
    await server.answer();
    expect(server.sent).toEqual([lab(1), lab(2)]);
    await server.answer();
    expect(store.getSnapshot().status).toBe("saved");
  });

  it("goes back to what is stored when a change is turned down", async () => {
    const server = fakeServer();
    const store = createAccountStore(initial, server.send);
    store.dispatch(rename("One"));
    store.dispatch(rename("Two"));
    await server.answer({ status: "rejected", message: "No", workspace: initial });
    expect(store.getSnapshot()).toEqual({
      workspace: initial,
      status: "saved",
      problem: "No",
    });
    expect(server.sent).toHaveLength(1);
  });

  it("keeps changes when the server can't be reached, and retries them", async () => {
    const server = fakeServer();
    const store = createAccountStore(initial, server.send);
    store.dispatch(rename("Kept"));
    await server.fail();
    expect(store.getSnapshot().status).toBe("unreachable");
    expect(store.getSnapshot().workspace.business.name).toBe("Kept");
    store.retry();
    await server.answer();
    expect(server.sent).toEqual([rename("Kept"), rename("Kept")]);
    expect(store.getSnapshot().status).toBe("saved");
  });

  it("says so when the session has ended", async () => {
    const server = fakeServer();
    const store = createAccountStore(initial, server.send);
    store.dispatch(rename("Lost"));
    await server.answer({ status: "signedOut" });
    expect(store.getSnapshot().status).toBe("signedOut");
  });

  it("takes newer data from another device only when nothing is unsaved", async () => {
    const server = fakeServer();
    const store = createAccountStore(initial, server.send);
    const newer = { ...initial, candidates: [] };
    store.dispatch(rename("Mine"));
    store.refresh(newer);
    expect(store.getSnapshot().workspace.business.name).toBe("Mine");
    await server.answer();
    store.refresh(newer);
    expect(store.getSnapshot().workspace).toBe(newer);
  });

  it("sends streets tapped one after another together", async () => {
    const server = fakeServer();
    const store = createAccountStore(initial, server.send);
    const tap = (id: string, date: string | null) =>
      store.dispatch({ type: "markStreets", ids: [id], date });
    tap("a/1", "2026-12-10");
    tap("a/2", "2026-12-10");
    tap("a/3", "2026-12-10");
    tap("a/2", null);
    expect(server.sent).toEqual([]);
    expect(store.getSnapshot().status).toBe("saving");
    await vi.advanceTimersByTimeAsync(600);
    await server.answer();
    await server.answer();
    expect(server.sent).toEqual([
      { type: "markStreets", ids: ["a/1", "a/2", "a/3"], date: "2026-12-10" },
      { type: "markStreets", ids: ["a/2"], date: null },
    ]);
    expect(store.getSnapshot()).toMatchObject({ status: "saved" });
    expect(store.getSnapshot().workspace.streets.map(({ id }) => id)).toEqual(["a/1", "a/3"]);
  });

  it("never adds a street to a save that is already on its way", async () => {
    const server = fakeServer();
    const store = createAccountStore(initial, server.send);
    const tap = (id: string) =>
      store.dispatch({ type: "markStreets", ids: [id], date: "2026-12-10" });
    tap("a/1");
    await vi.advanceTimersByTimeAsync(600);
    tap("a/2");
    await server.answer();
    await server.answer();
    expect(server.sent).toMatchObject([{ ids: ["a/1"] }, { ids: ["a/2"] }]);
  });
});
