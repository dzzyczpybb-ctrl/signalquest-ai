import type { ReactNode } from "react";
import { Stat } from "@/components/ui/display";
import type { Evaluation, Payback, Scenario } from "@/lib/engine";
import { formatCents, formatNumber, plural } from "@/lib/format";
import { periodText } from "@/lib/labels";

const SCENARIOS: { key: Scenario; label: string }[] = [
  { key: "low", label: "Low" },
  { key: "base", label: "Likely" },
  { key: "high", label: "High" },
];

export function Money({ cents, unknown }: { cents: number | null; unknown?: string }) {
  if (cents === null && unknown)
    return <span className="text-muted">{unknown}</span>;
  return (
    <span className={cents !== null && cents < 0 ? "text-danger-text" : ""}>
      {formatCents(cents)}
    </span>
  );
}

function Table({
  caption,
  firstColumn,
  children,
}: {
  caption: ReactNode;
  firstColumn: string;
  children: ReactNode;
}) {
  return (
    <table className="w-full tabular-nums">
      <caption className="pb-2 text-left font-semibold">{caption}</caption>
      <thead>
        <tr className="border-b border-line text-sm text-muted">
          <th scope="col" className="py-2 pr-2 text-left font-medium">
            {firstColumn}
          </th>
          {SCENARIOS.map(({ key, label }) => (
            <th key={key} scope="col" className="py-2 pl-2 text-right font-medium">
              {label}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="[&>tr:last-child]:border-0">{children}</tbody>
    </table>
  );
}

function Row({
  label,
  strong,
  cell,
}: {
  label: string;
  strong?: boolean;
  cell: (scenario: Scenario) => ReactNode;
}) {
  return (
    <tr className={`border-b border-line ${strong ? "font-semibold" : ""}`}>
      <th scope="row" className="py-2 pr-2 text-left font-normal">
        {label}
      </th>
      {SCENARIOS.map(({ key }) => (
        <td key={key} className="py-2 pl-2 text-right whitespace-nowrap">
          {cell(key)}
        </td>
      ))}
    </tr>
  );
}

export function paybackText({ oneTime, recurring }: Payback): {
  value: string;
  note?: string;
} {
  if (recurring) {
    if (recurring.months === null) return { value: "Never" };
    const value =
      recurring.months === 0 ? "Right away" : plural(recurring.months, "month");
    if (recurring.withinExpectedRetention === false)
      return { value, note: "Longer than recurring customers usually stay" };
    if (recurring.withinExpectedRetention === null)
      return { value, note: "If recurring customers stay that long" };
    return { value, note: "For a recurring customer" };
  }
  if (oneTime)
    return oneTime === "recovered_at_first_job"
      ? { value: "First job" }
      : { value: "Not reached", note: "One job doesn't cover the cost" };
  return { value: "Not reached", note: "No customers in the likely case" };
}

/** The numbers the ranking is based on: 30 days, or 3 months if the owner chose it. */
export function ShortTermDetails({ evaluation }: { evaluation: Evaluation }) {
  const { scenarios, breakEvenCustomers, zeroCustomerExposureCents } =
    evaluation;
  const payback = paybackText(evaluation.payback);
  return (
    <div className="space-y-4">
      <Table
        caption={`First ${periodText(evaluation.rankingMonths)} (estimate)`}
        firstColumn="If it goes"
      >
        <Row
          label="New customers"
          cell={(key) => formatNumber(scenarios[key].customers)}
        />
        <Row
          label="Net after costs"
          strong
          cell={(key) => <Money cents={scenarios[key].netCents} />}
        />
        <Row
          label="Marketing spend per new customer"
          cell={(key) => <Money cents={scenarios[key].cacCents} unknown="Unknown" />}
        />
      </Table>
      <dl className="grid gap-4 sm:grid-cols-3">
        <Stat
          label="Break-even"
          value={
            breakEvenCustomers === null
              ? "Never"
              : plural(breakEvenCustomers, "customer")
          }
        />
        <Stat label="Payback" value={payback.value} note={payback.note} />
        <Stat
          label="If nobody signs up"
          value={<Money cents={-zeroCustomerExposureCents} />}
        />
      </dl>
    </div>
  );
}

/** Longer horizons. Always estimates, and never used for ranking. */
export function Projections({
  evaluation,
  retentionMonths,
}: {
  evaluation: Evaluation;
  /** Expected months a recurring customer stays; undefined if none are recurring. */
  retentionMonths: number | null | undefined;
}) {
  return (
    <div>
      <Table caption="Longer-term estimates" firstColumn="Total after">
        {evaluation.projections.map(({ months, netCents }) => (
          <Row
            key={months}
            label={plural(months, "month")}
            cell={(key) => <Money cents={netCents[key]} unknown="Unknown" />}
          />
        ))}
      </Table>
      <p className="mt-2 text-sm text-muted">
        {retentionMonths === undefined
          ? "One-time customers are counted once, so these totals don't grow."
          : retentionMonths === null
            ? "Add how long recurring customers stay in Settings to see later months."
            : `Assumes recurring customers stay ${plural(retentionMonths, "month")}. Not a guarantee, and not used in the ranking.`}
      </p>
    </div>
  );
}
