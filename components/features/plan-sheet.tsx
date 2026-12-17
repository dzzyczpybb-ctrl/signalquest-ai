import { useWorkspace } from "@/components/workspace/workspace-context";
import type { Idea } from "@/lib/ideas/catalog";
import { formatCents, formatDate, formatNumber, plural } from "@/lib/format";
import { CHANNEL_LABEL, periodText } from "@/lib/labels";
import {
  MEASUREMENT_DAYS,
  addDays,
  lastMeasuredDay,
} from "@/lib/workspace/selectors";
import type { Experiment } from "@/lib/workspace/types";
import { experimentTitle } from "./experiment-bits";

const REACH_COLUMN = {
  flyer: "Homes reached",
  referral: "Offers made",
  digital_ad: "Spent ($)",
} as const;

/** Used when a test was planned on the Compare page, without an idea. */
const STEPS = {
  flyer: ["Hand out your flyers or door hangers in the area you planned."],
  referral: ["Tell your current customers about the referral offer."],
  digital_ad: ["Run your ad in the area you planned, up to your budget."],
} as const;

/**
 * One page to carry while running a test: what to do, the promo code, the
 * dates, the goal and a tally to fill in by pen. Shown only when printing.
 * Every number comes from the saved forecast; nothing is worked out here.
 */
export function PlanSheet({
  experiment,
  idea,
}: {
  experiment: Experiment;
  idea: Idea | undefined;
}) {
  const { state, dataNote } = useWorkspace();
  const { forecast, startDate, promoCode, channel } = experiment;
  const { evaluation } = forecast;
  const { breakEvenCustomers, totalCostCents, scenarios } = evaluation;
  const reach = forecast.plannedExposure;

  const toDo: string[] = [];
  if (channel !== "digital_ad" && reach !== null)
    toDo.push(
      `Reach ${plural(reach, idea?.unit?.one ?? (channel === "flyer" ? "home" : "offer"), idea?.unit?.many)}.`,
    );
  toDo.push(
    `Spend ${formatCents(forecast.marketingSpendCents)} on marketing${forecast.extraCostsCents ? ` and ${formatCents(forecast.extraCostsCents)} on extras` : ""}.`,
  );

  return (
    <article className="hidden text-ink print:block" aria-label="Printable plan">
      <header className="border-b border-ink pb-2">
        <p className="text-sm">
          {state.business.name || "Your business"} · test plan from SignalQuest
          AI{dataNote ? ` · ${dataNote}` : ""}
        </p>
        <h1 className="text-title font-semibold">{experimentTitle(experiment)}</h1>
      </header>

      <div className="mt-3 grid grid-cols-2 gap-6">
        <section>
          <h2 className="text-section font-semibold">What to do</h2>
          <ol className="mt-1 list-decimal space-y-0.5 pl-5">
            {(idea?.steps ?? STEPS[channel]).map((step) => (
              <li key={step}>{step}</li>
            ))}
            {toDo.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </section>
        <section>
          <h2 className="text-section font-semibold">Ask every new customer</h2>
          <p className="mt-1">
            {idea?.measure ?? "Ask every new customer for this code, or how they heard about you."}
          </p>
          <p className="mt-2 inline-block rounded-button border-2 border-ink px-3 py-1 text-title font-semibold tracking-wider">
            {promoCode}
          </p>
        </section>
      </div>

      <section className="mt-3 grid grid-cols-3 gap-4 border-y border-line py-2">
        <p>
          <span className="block text-sm">Start</span>
          <strong>{startDate ? formatDate(startDate) : "______________"}</strong>
        </p>
        <p>
          <span className="block text-sm">Finish on day {MEASUREMENT_DAYS}</span>
          <strong>
            {startDate ? formatDate(lastMeasuredDay(startDate)) : "______________"}
          </strong>
        </p>
        <p>
          <span className="block text-sm">To cover the cost</span>
          <strong>
            {breakEvenCustomers === null
              ? "Not possible at these prices"
              : `${plural(Math.ceil(breakEvenCustomers), "new customer")} for ${formatCents(totalCostCents)}`}
          </strong>
        </p>
      </section>
      <p className="mt-1 text-sm">
        Most likely {plural(scenarios.base.customers, "new customer")} and{" "}
        {formatCents(scenarios.base.netCents)} after costs over{" "}
        {periodText(evaluation.rankingMonths)}. That&apos;s an estimate, not a
        promise.
      </p>

      <section className="mt-3">
        <h2 className="text-section font-semibold">Daily tally</h2>
        <table className="mt-1 w-full border-collapse text-sm">
          <caption className="sr-only">One row for each day of the test</caption>
          <thead>
            <tr className="text-left">
              <th scope="col" className="w-12 border border-line px-2 py-0.5">Day</th>
              <th scope="col" className="w-28 border border-line px-2 py-0.5">Date</th>
              <th scope="col" className="w-32 border border-line px-2 py-0.5">
                {REACH_COLUMN[channel]}
              </th>
              <th scope="col" className="w-32 border border-line px-2 py-0.5">New customers</th>
              <th scope="col" className="border border-line px-2 py-0.5">Notes (no names or addresses)</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: MEASUREMENT_DAYS }, (_, index) => (
              <tr key={index} className="h-[1.55rem]">
                <td className="border border-line px-2">{formatNumber(index + 1)}</td>
                <td className="border border-line px-2">
                  {startDate ? formatDate(addDays(startDate, index)) : ""}
                </td>
                <td className="border border-line" />
                <td className="border border-line" />
                <td className="border border-line" />
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-1 text-sm">
          Type each day into SignalQuest under Log results. {CHANNEL_LABEL[channel]}{" "}
          test, planned {formatDate(experiment.createdAt.slice(0, 10))}.
        </p>
      </section>
    </article>
  );
}
