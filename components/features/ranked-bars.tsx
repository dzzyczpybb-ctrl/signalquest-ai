import type { RankedCandidate } from "@/lib/engine";
import { formatCents } from "@/lib/format";

/**
 * Every test's 30-day range on one scale, so they can be compared at a glance.
 * The amounts are written out too, so the drawing itself is decorative.
 */
export function RankedBars({
  items,
  titleOf,
}: {
  items: RankedCandidate[];
  titleOf: (item: RankedCandidate) => string;
}) {
  const nets = items.flatMap(({ evaluation: { scenarios } }) => [
    scenarios.low.netCents,
    scenarios.base.netCents,
    scenarios.high.netCents,
  ]);
  const min = Math.min(0, ...nets);
  const span = Math.max(0, ...nets) - min || 1;
  const at = (cents: number) => ((cents - min) / span) * 100;
  const zero = at(0);

  return (
    <div>
      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        <li className="flex items-center gap-2">
          <span aria-hidden className="h-2.5 w-6 rounded-full bg-danger/60" />
          Loses money
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="h-2.5 w-6 rounded-full bg-signal/45" />
          Makes money
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-3 rounded-full bg-ink" />
          Likely
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="h-4 border-l border-dashed border-ink" />
          Break-even
        </li>
      </ul>
      <ol className="mt-2 divide-y divide-line">
        {items.map((item) => {
          const { low, base, high } = item.evaluation.scenarios;
          const left = at(Math.min(low.netCents, high.netCents));
          const right = at(Math.max(low.netCents, high.netCents));
          return (
            <li
              key={item.candidate.id}
              className="grid gap-x-6 py-4 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto] sm:items-center"
            >
              <p>
                <span className="block font-medium">{titleOf(item)}</span>
                <span className="block text-sm text-muted">
                  {formatCents(item.evaluation.totalCostCents)} total cost
                </span>
              </p>
              <div className="my-2 px-2 sm:my-0">
                <div aria-hidden className="relative h-6">
                  <span
                    className="absolute inset-y-0 border-l border-dashed border-ink/60"
                    style={{ left: `${zero}%` }}
                  />
                  {left < zero && (
                    <span
                      className="absolute inset-y-1.5 rounded-l-full bg-danger/60"
                      style={{
                        left: `${left}%`,
                        width: `${Math.min(right, zero) - left}%`,
                      }}
                    />
                  )}
                  {right > zero && (
                    <span
                      className="absolute inset-y-1.5 rounded-r-full bg-signal/45"
                      style={{
                        left: `${Math.max(left, zero)}%`,
                        width: `${right - Math.max(left, zero)}%`,
                      }}
                    />
                  )}
                  <span
                    className="absolute top-1/2 size-3.5 -translate-1/2 rounded-full bg-ink ring-2 ring-surface"
                    style={{ left: `${at(base.netCents)}%` }}
                  />
                </div>
              </div>
              <p className="sm:w-40 sm:text-right">
                <span className="block text-section font-semibold">
                  {formatCents(base.netCents)}
                </span>
                <span className="block text-sm text-muted">
                  {formatCents(low.netCents)} to {formatCents(high.netCents)}
                </span>
              </p>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
