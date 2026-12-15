"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { experimentTitle } from "@/components/features/experiment-bits";
import { irvine } from "@/lib/map/irvine";
import type { Workspace } from "@/lib/workspace/types";

const MOST = 8;

interface Item {
  label: string;
  kind: "Page" | "Area" | "Test";
  href: string;
}

const noChanges = () => () => {};
const useShortcut = () =>
  useSyncExternalStore(
    noChanges,
    () => (/mac|iphone|ipad/i.test(navigator.userAgent) ? "⌘K" : "Ctrl K"),
    () => "",
  );

function itemsFor(
  { experiments }: Workspace,
  basePath: string,
  pages: { label: string; path: string }[],
): Item[] {
  return [
    ...pages.map(({ label, path }) => ({
      label,
      kind: "Page" as const,
      href: `${basePath}${path}`,
    })),
    ...experiments.map((experiment) => ({
      label: experimentTitle(experiment),
      kind: "Test" as const,
      href: `${basePath}/experiments/${experiment.id}`,
    })),
    ...irvine.zones.map(({ id, name }) => ({
      label: name,
      kind: "Area" as const,
      href: `${basePath}/neighborhoods?area=${id}`,
    })),
  ];
}

/** Jumps to a page, a test or an area on the map. Opens with Cmd or Ctrl and K. */
export function QuickSearch({
  workspace,
  basePath,
  pages,
}: {
  workspace: Workspace;
  basePath: string;
  pages: { label: string; path: string }[];
}) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const inputId = useId();
  const [query, setQuery] = useState("");
  const shortcut = useShortcut();

  const text = query.trim().toLowerCase();
  const matches = itemsFor(workspace, basePath, pages)
    .filter(({ label }) => label.toLowerCase().includes(text))
    .slice(0, MOST);

  function open() {
    setQuery("");
    if (!dialog.current?.open) dialog.current?.showModal();
  }
  const close = () => dialog.current?.close();

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k")
        return;
      event.preventDefault();
      // Another question on screen comes first.
      if (!document.querySelector("dialog[open]")) open();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Next.js keeps hidden pages mounted, so close the dialog on the way out.
  useLayoutEffect(() => {
    const element = dialog.current;
    return () => element?.close();
  }, []);

  return (
    <>
      <button
        type="button"
        aria-keyshortcuts="Meta+K Control+K"
        onClick={open}
        className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2.5 rounded-button border border-line bg-canvas text-muted hover:border-muted/70 sm:w-80 sm:justify-start sm:px-3.5"
      >
        <Search aria-hidden className="size-[1.125rem] shrink-0" />
        {/* The name matches the words shown, so voice control can find it. */}
        <span className="sr-only sm:not-sr-only">Search pages, tests and areas</span>
        {shortcut && (
          <kbd
            aria-hidden
            className="ml-auto hidden rounded border border-line bg-surface px-1.5 font-sans text-xs lg:inline"
          >
            {shortcut}
          </kbd>
        )}
      </button>
      <dialog
        ref={dialog}
        aria-label="Search"
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
        className="mx-auto mt-[12vh] mb-auto w-[min(32rem,calc(100vw-2rem))] rounded-card border border-line bg-surface text-ink shadow-2xl backdrop:bg-black/50"
      >
        <form
          className="p-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!matches[0]) return;
            close();
            router.push(matches[0].href);
          }}
        >
          <label htmlFor={inputId} className="mb-1 block font-medium">
            Search pages, tests and areas
          </label>
          <input
            id={inputId}
            type="search"
            autoComplete="off"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="min-h-11 w-full rounded-button border border-muted/70 bg-surface px-3"
          />
          {matches.length > 0 ? (
            <ul className="mt-3">
              {matches.map(({ label, kind, href }) => (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={close}
                    className="flex min-h-11 items-center justify-between gap-4 rounded-button px-3 hover:bg-signal-soft focus-visible:bg-signal-soft"
                  >
                    {label}
                    <span className="text-sm text-muted">{kind}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p role="status" className="mt-3 px-3 py-2 text-muted">
              Nothing matches &quot;{query}&quot;.
            </p>
          )}
        </form>
      </dialog>
    </>
  );
}
