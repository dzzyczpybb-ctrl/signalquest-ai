import { COVERAGE_LABEL } from "@/lib/labels";
import type { CoverageStatus } from "@/lib/map/coverage";

const ORDER: CoverageStatus[] = ["none", "chosen", "testing", "marketed"];

/** The same for the close-up of one area's streets. */
export function StreetKey() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
      <li className="flex items-center gap-2">
        <span aria-hidden className="h-1.5 w-6 rounded-full bg-covered" />
        Covered
      </li>
      <li className="flex items-center gap-2">
        <span aria-hidden className="h-1.5 w-6 rounded-full bg-muted/50" />
        Not covered yet
      </li>
    </ul>
  );
}

/** Says what each map color means. */
export function StatusKey({
  statuses = ORDER,
  hasHeights = false,
  hasStreets = false,
}: {
  statuses?: CoverageStatus[];
  hasHeights?: boolean;
  /** Blocks also show how many of their streets are covered. */
  hasStreets?: boolean;
}) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
      {statuses.map((status) => (
        <li key={status} className="flex items-center gap-2">
          <span
            aria-hidden
            data-status={status}
            className="status-fill size-3.5 rounded-sm border border-muted/50 bg-(--status)"
          />
          {COVERAGE_LABEL[status]}
        </li>
      ))}
      {hasHeights && <li>Taller blocks have more homes</li>}
      {hasStreets && (
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-3.5 rounded-sm bg-covered" />
          Streets covered, spreading across the block
        </li>
      )}
    </ul>
  );
}
