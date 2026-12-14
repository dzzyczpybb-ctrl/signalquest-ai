import { COVERAGE_LABEL } from "@/lib/labels";
import type { CoverageStatus } from "@/lib/map/coverage";

const ORDER: CoverageStatus[] = ["none", "chosen", "testing", "marketed"];

/** Says what each map color means. */
export function StatusKey({
  statuses = ORDER,
  hasHeights = false,
}: {
  statuses?: CoverageStatus[];
  hasHeights?: boolean;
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
    </ul>
  );
}
