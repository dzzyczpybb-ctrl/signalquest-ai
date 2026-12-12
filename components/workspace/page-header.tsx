"use client";

import { Info } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/display";
import { useWorkspace } from "./workspace-context";

export function PageHeader({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  const { dataLabel } = useWorkspace();
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-title font-semibold">{title}</h1>
        {children && (
          <p className="mt-1 max-w-prose text-muted">{children}</p>
        )}
      </div>
      {dataLabel && (
        <Badge tone="gold" icon={Info}>
          {dataLabel}
        </Badge>
      )}
    </div>
  );
}
