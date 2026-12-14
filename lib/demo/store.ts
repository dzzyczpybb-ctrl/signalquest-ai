import { workspaceReducer, type WorkspaceAction } from "@/lib/workspace/reducer";
import { workspaceSchema, type Workspace } from "@/lib/workspace/types";

export interface DemoSnapshot {
  workspace: Workspace;
  /** False if this browser refuses to store data, so changes last until reload. */
  saved: boolean;
}

export interface DemoStore {
  getSnapshot(): DemoSnapshot;
  subscribe(listener: () => void): () => void;
  dispatch(action: WorkspaceAction): void;
  reset(): void;
}

/**
 * Keeps one demo workspace in the visitor's own browser. Nothing is sent to a
 * server. Unreadable or outdated saved data falls back to the starting data.
 */
export function createDemoStore(
  slug: string,
  seed: Workspace,
  storage: Pick<Storage, "getItem" | "setItem" | "removeItem"> | null,
): DemoStore {
  const key = `signalquest-demo:${slug}`;
  const listeners = new Set<() => void>();

  function read(): Workspace {
    try {
      const text = storage?.getItem(key);
      if (!text) return seed;
      const parsed = workspaceSchema.safeParse(JSON.parse(text));
      if (!parsed.success) return seed;
      // Demos saved before streets could be tracked start with none.
      return { ...parsed.data, streets: parsed.data.streets ?? seed.streets };
    } catch {
      return seed;
    }
  }

  let snapshot: DemoSnapshot = { workspace: read(), saved: storage !== null };

  function publish(next: DemoSnapshot) {
    snapshot = next;
    listeners.forEach((listener) => listener());
  }

  // Keeps two open tabs on the same demo in step.
  function onStorage(event: StorageEvent) {
    if (event.key === key || event.key === null)
      publish({ ...snapshot, workspace: read() });
  }

  return {
    getSnapshot: () => snapshot,

    subscribe(listener) {
      if (listeners.size === 0 && typeof window !== "undefined")
        window.addEventListener("storage", onStorage);
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0 && typeof window !== "undefined")
          window.removeEventListener("storage", onStorage);
      };
    },

    dispatch(action) {
      const workspace = workspaceReducer(snapshot.workspace, action);
      if (workspace === snapshot.workspace) return;
      let saved = false;
      try {
        if (storage) {
          storage.setItem(key, JSON.stringify(workspace));
          saved = true;
        }
      } catch {
        // Storage is full or blocked. Keep working in memory.
      }
      publish({ workspace, saved });
    },

    reset() {
      try {
        storage?.removeItem(key);
      } catch {
        // Nothing was stored, so there is nothing to clear.
      }
      publish({ workspace: seed, saved: storage !== null });
    },
  };
}
