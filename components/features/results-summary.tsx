"use client";

import { Metric, MetricStrip } from "@/components/ui/progress";
import { useWorkspace } from "@/components/workspace/workspace-context";
import { formatCents, formatNumber, plural } from "@/lib/format";
import { CHANNEL_LABEL } from "@/lib/labels";
import { costByChannel, totalsOf } from "@/lib/workspace/totals";
import type { Experiment } from "@/lib/workspace/types";
import { customerWorth } from "@/lib/workspace/what-if";

/** Says how many tests a total leaves out, if any. */
export const missingNote = (missing: number) =>
  missing > 0 ? `Not counting ${plural(missing, "test")} with unknowns` : null;

/** The headline numbers from all finished tests. */
export function ResultMetrics({ completed }: { completed: Experiment[] }) {
  const { state } = useWorkspace();
  const { net, customers, costPerCustomer, madeMoney, worstNetCents } =
    totalsOf(completed);
  return (
    <MetricStrip label="All finished tests">
      <Metric
        label="Made after costs"
        value={formatCents(net.total)}
        note={
          missingNote(net.missing) ??
          `From ${plural(completed.length, "finished test")}`
        }
      />
      <Metric
        label="New customers"
        value={formatNumber(customers.total)}
        note={missingNote(customers.missing) ?? "As you logged them"}
      />
      <Metric
        label="Marketing spend per new customer"
        value={formatCents(costPerCustomer.cents)}
        note={`A new one is worth ${formatCents(customerWorth(state.business.economics))} in 30 days (estimate)`}
      />
      <Metric
        label="Tests that made money"
        value={
          madeMoney.of === 0
            ? "Unknown"
            : `${madeMoney.count} of ${madeMoney.of}`
        }
        note={
          worstNetCents === null
            ? undefined
            : `Worst result ${formatCents(worstNetCents)}`
        }
      />
    </MetricStrip>
  );
}

/** Marketing spent per new customer on each channel, against what one is worth. */
export function ChannelCosts({ completed }: { completed: Experiment[] }) {
  const { state } = useWorkspace();
  const rows = costByChannel(completed);
  const worth = customerWorth(state.business.economics);
  const most = Math.max(...rows.map(({ cents }) => cents ?? 0), worth ?? 0, 1);
  return (
    <>
      <ul className="space-y-5 print:space-y-2">
        {rows.map(({ channel, cents, customers, tests }) => (
          <li key={channel}>
            <div className="flex items-baseline justify-between gap-4">
              <span className="font-medium">{CHANNEL_LABEL[channel]}</span>
              <span className="font-semibold">
                {cents === null ? "No customers" : formatCents(cents)}
              </span>
            </div>
            <div aria-hidden className="relative my-2 h-3">
              <div
                className="h-full min-w-1 rounded-r-full bg-signal"
                style={{ width: `${((cents ?? 0) / most) * 100}%` }}
              />
              {worth !== null && worth > 0 && (
                <span
                  className="absolute -inset-y-1 border-l-2 border-dashed border-ink"
                  style={{ left: `calc(${(worth / most) * 100}% - 2px)` }}
                />
              )}
            </div>
            <p className="text-sm text-muted">
              {plural(customers, "customer")} from {plural(tests, "test")}
            </p>
          </li>
        ))}
      </ul>
      <p className="mt-5 text-sm text-muted print:mt-3">
        {worth !== null && worth > 0 && (
          <>
            The dashed line is what a new customer is worth in 30 days,{" "}
            {formatCents(worth)} (estimate).{" "}
          </>
        )}
        With this few tests, treat this as a hint, not a rule.
      </p>
    </>
  );
}
