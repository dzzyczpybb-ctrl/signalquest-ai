"use client";

import {
  ChartLine,
  CirclePlus,
  ClipboardPen,
  LayoutDashboard,
  MapPinned,
  Scale,
  Settings,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import type { Workspace } from "@/lib/workspace/types";
import { Logo } from "./logo";
import { LookSwitch } from "./look";
import { QuickSearch } from "./quick-search";

const NAV = [
  { path: "", label: "Dashboard", short: "Home", icon: LayoutDashboard },
  { path: "/neighborhoods", label: "Areas", short: "Areas", icon: MapPinned },
  { path: "/lab", label: "Compare tests", short: "Compare", icon: Scale },
  { path: "/history", label: "Results", short: "Results", icon: ChartLine },
  { path: "/settings", label: "Settings", short: "Settings", icon: Settings },
];

/** Where setting up a test starts step by step. The demo only, for now. */
const GUIDED_NAV = NAV.map((item) =>
  item.path === "/lab"
    ? { path: "/start", label: "Start a test", short: "Start", icon: CirclePlus }
    : item,
);

type NavItem = (typeof NAV)[number];

function currentPath(
  pathname: string,
  basePath: string,
  nav: readonly NavItem[],
): string {
  const path = pathname.slice(basePath.length);
  const setUp = nav.some((item) => item.path === "/start") ? "/start" : "/lab";
  // A recommendation is the result of comparing tests.
  if (path.startsWith("/recommendation") || path.startsWith("/lab"))
    return setUp;
  if (path.startsWith("/experiments")) return "/history";
  return path;
}

interface LinksProps {
  basePath: string;
  nav: readonly NavItem[];
  current?: string;
}

function SideLinks({ basePath, nav, current }: LinksProps) {
  return (
    <ul className="space-y-1">
      {nav.map(({ path, label, icon: Icon }) => (
        <li key={path}>
          <Link
            href={`${basePath}${path}`}
            aria-current={current === path ? "page" : undefined}
            className={`flex min-h-11 items-center gap-3 rounded-button px-3 ${
              current === path
                ? "bg-signal-soft font-semibold text-signal"
                : "font-medium text-muted hover:bg-canvas hover:text-ink"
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

function BottomLinks({ basePath, nav, current }: LinksProps) {
  return (
    <ul className="grid grid-cols-5">
      {nav.map(({ path, label, short, icon: Icon }) => (
        <li key={path}>
          <Link
            href={`${basePath}${path}`}
            // Starts with the word shown, so voice control can find it.
            aria-label={label.startsWith(short) ? label : `${short}, ${label}`}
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
  nav,
  links: Links,
}: {
  basePath: string;
  nav: readonly NavItem[];
  links: typeof SideLinks;
}) {
  return (
    <Links
      basePath={basePath}
      nav={nav}
      current={currentPath(usePathname(), basePath, nav)}
    />
  );
}

function NavLinks({
  basePath,
  nav,
  links: Links,
}: {
  basePath: string;
  nav: readonly NavItem[];
  links: typeof SideLinks;
}) {
  return (
    <Suspense fallback={<Links basePath={basePath} nav={nav} />}>
      <WithCurrentPath basePath={basePath} nav={nav} links={Links} />
    </Suspense>
  );
}

export function AppShell({
  basePath,
  footer,
  logHref,
  workspace,
  guided = false,
  children,
}: {
  basePath: string;
  /** Shows "Start a test", the step-by-step setup, instead of "Compare tests". */
  guided?: boolean;
  /** Workspace name and account links, at the bottom of the sidebar. */
  footer: ReactNode;
  /** Where to log results for the running experiment, if there is one. */
  logHref?: string;
  /** What search looks through. Left out while the workspace is loading. */
  workspace?: Workspace;
  children: ReactNode;
}) {
  const nav = guided ? GUIDED_NAV : NAV;
  return (
    <div className="flex min-h-dvh flex-1 flex-col lg:flex-row print:block">
      <a
        href="#main"
        className="sr-only z-50 rounded-button bg-signal px-4 py-3 text-surface focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to main content
      </a>

      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-surface p-3 lg:flex print:hidden">
        <Link
          href="/"
          className="flex min-h-11 items-center rounded-button px-3 pt-1"
        >
          <Logo />
        </Link>
        <nav aria-label="Main" className="mt-4 flex-1">
          <NavLinks basePath={basePath} nav={nav} links={SideLinks} />
        </nav>
        <div className="border-t border-line px-3 pt-4">{footer}</div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex min-h-16 items-center gap-2 border-b border-line bg-surface px-4 sm:px-6 lg:px-8 print:hidden">
          <Link
            href="/"
            className="mr-auto flex min-h-11 items-center rounded-button lg:hidden"
          >
            <Logo compact={logHref !== undefined} />
          </Link>
          {workspace && (
            <QuickSearch
              workspace={workspace}
              basePath={basePath}
              pages={guided ? [...GUIDED_NAV, NAV[2]] : NAV}
            />
          )}
          <div className="flex items-center gap-2 lg:ml-auto">
            {logHref && (
              <ButtonLink href={logHref}>
                <ClipboardPen aria-hidden className="size-4" />
                Log results
              </ButtonLink>
            )}
            <LookSwitch />
          </div>
        </header>

        <main
          id="main"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl min-w-0 flex-1 px-4 pt-6 pb-28 outline-none sm:px-6 lg:px-8 lg:pt-8 lg:pb-12 print:p-0"
        >
          {children}
        </main>
      </div>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
      >
        <NavLinks basePath={basePath} nav={nav} links={BottomLinks} />
      </nav>
    </div>
  );
}
