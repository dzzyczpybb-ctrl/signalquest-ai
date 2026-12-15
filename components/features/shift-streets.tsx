"use client";

import { useMemo, useState } from "react";
import { useStreets } from "@/components/map/use-streets";
import { useWorkspace } from "@/components/workspace/workspace-context";
import { StreetChecklist } from "./street-checklist";

/** The streets done on one shift. Optional, and folded away until opened. */
export function ShiftStreets({
  areaId,
  date,
  picked,
  onChange,
}: {
  areaId: string;
  date: string;
  picked: readonly string[];
  onChange: (picked: string[]) => void;
}) {
  const { state } = useWorkspace();
  const [isOpen, setIsOpen] = useState(false);
  const { shapes, hasFailed } = useStreets(isOpen ? areaId : null);
  const earlier = useMemo(
    () => new Map(state.streets.map((street) => [street.id, street.date])),
    [state.streets],
  );
  return (
    <details
      className="rounded-button border border-line px-4"
      onToggle={(event) => setIsOpen(event.currentTarget.open)}
    >
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 font-medium">
        Which streets did you do? (optional)
        <span className="shrink-0 text-sm font-normal text-muted">
          {picked.length > 0 ? `${picked.length} ticked` : "Choose"}
        </span>
      </summary>
      <div className="max-w-md pt-2 pb-4">
        {shapes ? (
          <StreetChecklist
            shapes={shapes}
            dates={new Map(picked.map((id) => [id, date]))}
            earlier={earlier}
            onToggle={(id) =>
              onChange(
                picked.includes(id)
                  ? picked.filter((other) => other !== id)
                  : [...picked, id],
              )
            }
          />
        ) : (
          <p role="status" className="text-muted">
            {hasFailed
              ? "The streets didn't load. You can still add the shift, and mark streets later under Areas."
              : "Loading the streets…"}
          </p>
        )}
      </div>
    </details>
  );
}
