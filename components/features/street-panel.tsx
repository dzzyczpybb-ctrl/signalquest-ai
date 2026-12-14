"use client";

import { ArrowLeft } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Alert } from "@/components/ui/display";
import { TextField } from "@/components/ui/fields";
import { Progress } from "@/components/ui/progress";
import { useWorkspace } from "@/components/workspace/workspace-context";
import { formatNumber, plural, todayIso } from "@/lib/format";
import { COVERAGE_LABEL } from "@/lib/labels";
import type { ZoneCoverage } from "@/lib/map/coverage";
import type { StreetShapes } from "@/lib/map/streets";
import { StreetChecklist } from "./street-checklist";

/** Rounded down, so it says 100% only when nothing is left. */
const percent = (share: number) =>
  share > 0 && share < 0.01 ? "Less than 1%" : `${Math.floor(share * 100)}%`;

/** Everything about one area's streets, beside the map that shows them. */
export function StreetPanel({
  item,
  shapes,
  hasFailed,
  dates,
  date,
  onChangeDate,
  onToggleStreet,
  onToggleArea,
  onBack,
}: {
  item: ZoneCoverage;
  shapes: StreetShapes | null;
  hasFailed: boolean;
  dates: ReadonlyMap<string, string>;
  /** The day given to streets marked next. */
  date: string;
  onChangeDate: (date: string) => void;
  onToggleStreet: (streetId: string) => void;
  onToggleArea: () => void;
  onBack: () => void;
}) {
  const { basePath } = useWorkspace();
  const { zone, status, isChosen } = item;
  const { covered, total } = item.streets!;
  const left = total - covered;
  return (
    <div className="space-y-4">
      <Button variant="quiet" className="-ml-4" onClick={onBack}>
        <ArrowLeft aria-hidden className="size-4" />
        All areas
      </Button>
      <div>
        <h3 className="text-section font-semibold">{zone.name}</h3>
        <p className="text-sm text-muted">
          {COVERAGE_LABEL[status]} · {plural(zone.homes, "home")} in 2020
        </p>
      </div>
      <Progress
        label="Streets covered"
        value={`${formatNumber(covered)} of ${formatNumber(total)}`}
        share={covered / total}
        note={
          left === 0
            ? "You've covered every street here."
            : `${percent(covered / total)} covered, ${formatNumber(left)} to go`
        }
      />
      <div className="flex flex-wrap gap-2">
        {isChosen && (
          <ButtonLink href={`${basePath}/lab`} variant="secondary">
            Plan a test
          </ButtonLink>
        )}
        <Button variant={isChosen ? "quiet" : "primary"} onClick={onToggleArea}>
          {isChosen ? "Stop using" : "Use this area"}
        </Button>
      </div>
      <TextField
        label="Day you covered them"
        type="date"
        value={date}
        max={todayIso()}
        onChange={(event) => onChangeDate(event.target.value)}
      />
      {shapes ? (
        <StreetChecklist
          shapes={shapes}
          dates={dates}
          onToggle={onToggleStreet}
        />
      ) : hasFailed ? (
        <Alert tone="info" title="The streets couldn't be shown">
          Check your connection, then open this area again.
        </Alert>
      ) : (
        <p role="status" className="text-muted">
          Loading the streets…
        </p>
      )}
    </div>
  );
}
