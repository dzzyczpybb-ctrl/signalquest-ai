"use client";

import { Info } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/display";
import { useWorkspace } from "./workspace-context";

/** Marks numbers that aren't a real business's own. Every page must show it. */
export function DataLabel() {
  const { dataLabel } = useWorkspace();
  return (
    dataLabel && (
      <Badge tone="gold" icon={Info}>
        {dataLabel}
      </Badge>
    )
  );
}

export function PageHeader({
  title,
  action,
  children,
}: {
  title: string;
  /** The page's main button, if it has one. */
  action?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-title font-semibold">{title}</h1>
        {children && (
          <p className="mt-1 max-w-prose text-muted">{children}</p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <DataLabel />
        {action}
      </div>
    </div>
  );
}
