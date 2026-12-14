import type { ChangeOutcome } from "./changes";
import { workspaceReducer, type WorkspaceAction } from "./reducer";
import type { Workspace } from "./types";

/** Typing in the lab, and tapping streets, saves after a short pause. */
const PAUSE_MS = 600;
/** The most streets put together into one save. */
export const MOST_AT_ONCE = 100;

/** One change that does the work of two, or null if both are needed. */
function combine(
  last: WorkspaceAction,
  next: WorkspaceAction,
): WorkspaceAction | null {
  // Only the newest lab entries matter.
  if (last.type === "setCandidates" && next.type === "setCandidates") return next;
  if (
    last.type === "markStreets" &&
    next.type === "markStreets" &&
    last.date === next.date
  ) {
    const ids = [...new Set([...last.ids, ...next.ids])];
    return ids.length <= MOST_AT_ONCE ? { ...next, ids } : null;
  }
  return null;
}

export interface AccountSnapshot {
  workspace: Workspace;
  /**
   * - saved: everything is stored.
   * - saving: changes are on their way.
   * - unreachable: the server didn't answer. Changes are kept for a retry.
   * - signedOut: the session ended before the change was stored.
   */
  status: "saved" | "saving" | "unreachable" | "signedOut";
  /** Why the last change was undone, if it was. */
  problem: string | null;
}

/**
 * Keeps a signed-in owner's workspace in step with the server. Changes show at
 * once and are sent one at a time, in order. If the server turns one down, the
 * screen goes back to what is really stored.
 */
export function createAccountStore(
  initial: Workspace,
  send: (action: WorkspaceAction) => Promise<ChangeOutcome>,
) {
  const listeners = new Set<() => void>();
  let snapshot: AccountSnapshot = {
    workspace: initial,
    status: "saved",
    problem: null,
  };
  let queue: WorkspaceAction[] = [];
  let isSending = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function publish(change: Partial<AccountSnapshot>) {
    snapshot = { ...snapshot, ...change };
    listeners.forEach((listener) => listener());
  }

  async function flush() {
    clearTimeout(timer);
    if (isSending) return;
    isSending = true;
    while (queue.length > 0) {
      let outcome: ChangeOutcome;
      try {
        outcome = await send(queue[0]);
      } catch {
        publish({ status: "unreachable" });
        break;
      }
      if (outcome.status === "signedOut") {
        publish({ status: "signedOut" });
        break;
      }
      if (outcome.status === "rejected") {
        // Later changes were built on this one, so they can't be kept.
        queue = [];
        publish({ workspace: outcome.workspace, problem: outcome.message });
      } else {
        queue.shift();
      }
      if (queue.length === 0) publish({ status: "saved" });
    }
    isSending = false;
  }

  return {
    getSnapshot: () => snapshot,

    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    dispatch(action: WorkspaceAction) {
      const workspace = workspaceReducer(snapshot.workspace, action);
      if (workspace === snapshot.workspace) return;

      // Never replace a change that is being sent.
      const firstWaiting = isSending ? 1 : 0;
      const last = queue.length > firstWaiting ? queue.at(-1)! : null;
      const combined = last && combine(last, action);
      if (combined) queue[queue.length - 1] = combined;
      else queue.push(action);

      publish({ workspace, status: "saving", problem: null });
      clearTimeout(timer);
      if (action.type === "setCandidates" || action.type === "markStreets")
        timer = setTimeout(flush, PAUSE_MS);
      else void flush();
    },

    retry() {
      publish({ status: "saving" });
      void flush();
    },

    /** Shows newer data from another device, unless something is still unsaved. */
    refresh(workspace: Workspace) {
      if (queue.length === 0 && !isSending) publish({ workspace });
    },
  };
}

export type AccountStore = ReturnType<typeof createAccountStore>;
