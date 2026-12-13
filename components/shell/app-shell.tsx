"use client";

import {
  ClipboardPen,
  FlaskConical,
  History,
  LayoutDashboard,
  MapPinned,
  Settings,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";

const NAV = [
  { path: "", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  {
    path: "/neighborhoods",
    label: "Neighborhood Explorer",
    short: "Areas",
    icon: MapPinned,
  },
  { path: "/lab", label: "Experiment Lab", short: "Lab", icon: FlaskConical },
  {
    path: "/history",
    label: "Results & History",
    short: "Results",
    icon: History,
  },
  { path: "/settings", label: "Settings", short: "Settings", icon: Settings },
];

function currentPath(pathname: string, basePath: string): string {
  const path = pathname.slice(basePath.length);
  // A recommendation is the result of a comparison in the lab.
  if (path.startsWith("/recommendation")) return "/lab";
  if (path.startsWith("/experiments")) return "/history";
  return path;
}

function SideLinks({
  basePath,
  current,
}: {
  basePath: string;
  current?: string;
}) {
  return (
    <ul className="space-y-1">
      {NAV.map(({ path, label, icon: Icon }) => (
        <li key={path}>
          <Link
            href={`${basePath}${path}`}
            aria-current={current === path ? "page" : undefined}
            className={`flex min-h-11 items-center gap-3 rounded-button px-3 ${
              current === path
                ? "bg-signal-soft font-semibold text-signal"
                : "text-muted hover:bg-canvas hover:text-ink"
            }`}
          >
            <Icon aria-hidden className="size-5 shrink-0" />
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
}

function BottomLinks({
  basePath,
  current,
}: {
  basePath: string;
  current?: string;
}) {
  return (
    <ul className="grid grid-cols-5">
      {NAV.map(({ path, label, short, icon: Icon }) => (
        <li key={path}>
          <Link
            href={`${basePath}${path}`}
            aria-label={label}
            aria-current={current === path ? "page" : undefined}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs ${
              current === path ? "font-semibold text-signal" : "text-muted"
            }`}
          >
            <span
              className={`rounded-full px-3 py-0.5 ${current === path ? "bg-signal-soft" : ""}`}
            >
              <Icon aria-hidden className="size-5" />
            </span>
            {short}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The path isn't known while the page shell is being prerendered. */
function WithCurrentPath({
  basePath,
  links: Links,
}: {
  basePath: string;
  links: typeof SideLinks;
}) {
  return <Links basePath={basePath} current={currentPath(usePathname(), basePath)} />;
}

function NavLinks({
  basePath,
  links: Links,
}: {
  basePath: string;
  links: typeof SideLinks;
}) {
  return (
    <Suspense fallback={<Links basePath={basePath} />}>
      <WithCurrentPath basePath={basePath} links={Links} />
    </Suspense>
  );
}

export function AppShell({
  basePath,
  footer,
  logHref,
  children,
}: {
  basePath: string;
  /** Workspace name and account links, at the bottom of the sidebar. */
  footer: ReactNode;
  /** Where to log results for the running experiment, if there is one. */
  logHref?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col lg:flex-row">
      <a
        href="#main"
        className="sr-only z-50 rounded-button bg-signal px-4 py-3 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to main content
      </a>

      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-surface p-4 lg:flex">
        <Link
          href="/"
          className="flex min-h-11 items-center rounded-button px-3 text-section font-semibold text-signal"
        >
          SignalQuest AI
        </Link>
        <nav aria-label="Main" className="mt-4 flex-1">
          <NavLinks basePath={basePath} links={SideLinks} />
        </nav>
        <div className="border-t border-line px-3 pt-4">{footer}</div>
      </aside>

      <header className="flex min-h-14 items-center justify-between gap-3 border-b border-line bg-surface px-4 lg:hidden">
        <Link href="/" className="py-3 font-semibold text-signal">
          SignalQuest AI
        </Link>
        {logHref && (
          <ButtonLink href={logHref} className="my-1">
            <ClipboardPen aria-hidden className="size-4" />
            Log results
          </ButtonLink>
        )}
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 pt-6 pb-28 outline-none sm:px-6 lg:px-8 lg:pb-12"
      >
        {children}
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <NavLinks basePath={basePath} links={BottomLinks} />
      </nav>
    </div>
  );
}
