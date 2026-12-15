import { ViewTransition, type ReactNode } from "react";

/**
 * Fades a new page up into place when you follow a link. It goes in a
 * template.tsx, which Next.js rebuilds on every page change. The header and
 * the navigation stay still, so it's clear only the page changed.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page-in" exit="page-out" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
