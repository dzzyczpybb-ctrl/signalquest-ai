import type { ReactNode } from "react";
import { Badge } from "@/components/ui/display";
import type { RankedCandidate } from "@/lib/engine";
import { formatCents, formatNumber, plural } from "@/lib/format";
import { WARNING_TEXT, periodText } from "@/lib/labels";
import { Money, paybackText } from "./evaluation-details";

type Cell = { value: ReactNode; note?: ReactNode };

/**
 * Every ranked test in its own column, so the same number can be read across
 * without switching between tests. Phones scroll sideways, with the row names
 * kept in place.
 */
export function SideBySide({
  items,
  best,
  evidence,
  titleOf,
  retentionMonths,
  action,
}: {
  items: RankedCandidate[];
  best?: RankedCandidate;
  evidence?: RankedCandidate;
  titleOf: (item: RankedCandidate) => string;
  /** Expected months a recurring customer stays; undefined if none are recurring. */
  retentionMonths: number | null | undefined;
  action: (item: RankedCandidate) => ReactNode;
}) {
  const rows: { label: string; strong?: boolean; cell: (item: RankedCandidate) => Cell }[] = [
    {
      label: "Total cost",
      cell: ({ candidate, evaluation }) => ({
        value: formatCents(evaluation.totalCostCents),
        note: `${formatCents(candidate.marketingSpendCents)} marketing, ${formatCents(candidate.extraCostsCents)} extra`,
      }),
    },
    {
      label: "New customers, likely",
      cell: ({ evaluation: { scenarios } }) => ({
        value: formatNumber(scenarios.base.customers),
        note: `${formatNumber(scenarios.low.customers)} to ${formatNumber(scenarios.high.customers)}`,
      }),
    },
    {
      label: `Likely net, ${periodText(items[0]?.evaluation.rankingMonths)}`,
      strong: true,
      cell: ({ evaluation }) => ({
        value: <Money cents={evaluation.scenarios.base.netCents} />,
        note: "Estimate, after costs",
      }),
    },
    {
      label: "Low case",
      cell: ({ evaluation }) => ({
        value: <Money cents={evaluation.scenarios.low.netCents} />,
      }),
    },
    {
      label: "High case",
      cell: ({ evaluation }) => ({
        value: <Money cents={evaluation.scenarios.high.netCents} />,
      }),
    },
    {
      label: "If nobody signs up",
      cell: ({ evaluation }) => ({
        value: <Money cents={-evaluation.zeroCustomerExposureCents} />,
      }),
    },
    {
      label: "Break-even",
      cell: ({ evaluation: { breakEvenCustomers } }) => ({
        value:
          breakEvenCustomers === null
            ? "Never"
            : plural(breakEvenCustomers, "customer"),
      }),
    },
    {
      label: "Marketing spend per new customer",
      cell: ({ evaluation }) => ({
        value: (
          <Money cents={evaluation.scenarios.base.cacCents} unknown="Unknown" />
        ),
        note: "Likely case",
      }),
    },
    {
      label: "Payback",
      cell: ({ evaluation }) => paybackText(evaluation.payback),
    },
    {
      label: "After 12 months, likely",
      cell: ({ evaluation }) => ({
        value: (
          <Money
            cents={
              evaluation.projections.find(({ months }) => months === 12)
                ?.netCents.base ?? null
            }
            unknown="Unknown"
          />
        ),
        note: "Estimate, not used to rank",
      }),
    },
  ];
  if (items.some(({ warnings }) => warnings.length > 0))
    rows.push({
      label: "Watch out",
      cell: ({ warnings }) => ({
        value:
          warnings.length > 0 ? (
            <span className="text-warning-text">
              {warnings.map((warning) => WARNING_TEXT[warning]).join(" ")}
            </span>
          ) : (
            <span className="text-muted">Nothing</span>
          ),
      }),
    });

  const highlight = (item: RankedCandidate) =>
    item === best ? "bg-signal-soft/60" : "";
  const rowHead =
    "sticky left-0 z-10 bg-surface py-3 pr-2 text-left align-top text-sm font-normal sm:pr-3 sm:text-body";

  return (
    <div>
      <h3 id="side-by-side-title" className="font-semibold">
        {items.length > 1 ? "Side by side" : "The numbers"}
      </h3>
      <p className="mb-3 text-muted">
        Read across a row to compare one number. Best first.
      </p>
      {items.length > 2 && (
        <p className="mb-2 text-sm text-muted sm:hidden">
          Scroll sideways to see every test.
        </p>
      )}
      <div
        role="region"
        aria-labelledby="side-by-side-title"
        tabIndex={0}
        className="overflow-x-auto"
      >
        <table className="w-full border-collapse tabular-nums">
          <caption className="sr-only">The tests side by side, best first</caption>
          <thead>
            <tr className="border-b border-line">
              <td className="sticky left-0 z-10 w-24 min-w-24 bg-surface sm:w-48" />
              {items.map((item) => (
                <th
                  key={item.candidate.id}
                  scope="col"
                  className={`min-w-26 px-2 pt-1 pb-3 text-left align-bottom font-semibold sm:min-w-44 sm:px-3 ${highlight(item)} ${item === best ? "rounded-t-card" : ""}`}
                >
                  <span className="block">
                    {item.rank}. {titleOf(item)}
                  </span>
                  {item === best && (
                    <span className="mt-1 block">
                      <Badge tone="accent">Recommended</Badge>
                    </span>
                  )}
                  {item === evidence && (
                    <span className="mt-1 block">
                      <Badge tone="gold">Cheapest way to learn</Badge>
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ label, strong, cell }) => (
              <tr key={label} className="border-b border-line">
                <th scope="row" className={`${rowHead} ${strong ? "font-semibold" : ""}`}>
                  {label}
                </th>
                {items.map((item) => {
                  const { value, note } = cell(item);
                  return (
                    <td
                      key={item.candidate.id}
                      className={`px-2 py-3 align-top sm:px-3 ${highlight(item)}`}
                    >
                      <span
                        className={`block ${strong ? "text-section font-semibold" : ""}`}
                      >
                        {value}
                      </span>
                      {note && (
                        <span className="block text-sm text-muted">{note}</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
            <tr>
              <td className="sticky left-0 z-10 bg-surface" />
              {items.map((item) => (
                <td
                  key={item.candidate.id}
                  className={`px-2 py-3 align-top sm:px-3 ${highlight(item)} ${item === best ? "rounded-b-card" : ""}`}
                >
                  {action(item)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-muted">
        {retentionMonths === undefined
          ? "One-time customers are counted once, so the 12-month totals don't grow."
          : retentionMonths === null
            ? "Add how long recurring customers stay in Settings to see the 12-month totals."
            : `12-month totals assume recurring customers stay ${plural(retentionMonths, "month")}.`}
      </p>
    </div>
  );
}
