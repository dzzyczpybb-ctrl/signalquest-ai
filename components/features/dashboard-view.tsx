"use client";

import {
  ArrowRight,
  ChartLine,
  Clock,
  MapPinned,
  Scale,
  Settings,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, type ReactNode } from "react";
import { CityBlocksLazy } from "@/components/map/city-blocks-lazy";
import { StatusKey } from "@/components/map/status-key";
import { ButtonLink } from "@/components/ui/button";
import { Alert, Card, EmptyState, SectionTitle } from "@/components/ui/display";
import { Metric, MetricStrip, Progress } from "@/components/ui/progress";
import { DataLabel } from "@/components/workspace/page-header";
import { useWorkspace } from "@/components/workspace/workspace-context";
import { resolveEconomics } from "@/lib/engine";
import {
  formatCents,
  formatDate,
  formatNumber,
  plural,
  todayIso,
} from "@/lib/format";
import { periodText } from "@/lib/labels";
import { coverageOf, type ZoneCoverage } from "@/lib/map/coverage";
import { mapZones } from "@/lib/map/zones";
import {
  MEASUREMENT_DAYS,
  activeExperiment,
  comparisonIsStale,
  finishedExperiments,
  retentionOf,
} from "@/lib/workspace/selectors";
import {
  runningTotal,
  testProgress,
  type TestProgress,
} from "@/lib/workspace/totals";
import type { Experiment, Workspace } from "@/lib/workspace/types";
import { customerWorth } from "@/lib/workspace/what-if";
import {
  COMPARISON_TEXT,
  experimentTitle,
  netOutcome,
} from "./experiment-bits";
import { ResultMetrics, missingNote } from "./results-summary";
import { RunningChart } from "./running-chart";

interface Focus {
  /** What's happening, in a few words above the headline. */
  status?: string;
  title: string;
  text: ReactNode;
  action: string;
  href: string;
  second?: { action: string; href: string };
  /** How it goes from here, for an owner with nothing planned yet. */
  steps?: string[];
}

function runningFocus(active: Experiment, progress: TestProgress): Focus {
  const { day, isOver, customers, toBreakEven } = progress;
  const { breakEvenCustomers, totalCostCents } = active.forecast.evaluation;
  const path = `/experiments/${active.id}`;
  const common = {
    status: `${experimentTitle(active)}, ${isOver ? "ready to finish" : `day ${day}`}`,
    action: "Log results",
    href: `${path}/log`,
    second: { action: "View plan", href: path },
  };
  if (isOver)
    return {
      ...common,
      title: `The ${MEASUREMENT_DAYS} days are up`,
      text: "Add your final results to see how the test compares with the forecast.",
    };
  if (toBreakEven === null)
    return {
      ...common,
      title: `${experimentTitle(active)} is running`,
      text: "Log each shift while it's fresh, so the result is one you can trust.",
    };
  return {
    ...common,
    title:
      toBreakEven === 0
        ? "This test has likely paid for itself"
        : `${plural(toBreakEven, "more customer")} to break even`,
    text: (
      <>
        {customers.isMinimum ? "At least " : ""}
        {plural(customers.logged!, "new customer")} logged. Your plan needs{" "}
        {formatNumber(breakEvenCustomers)} to cover its{" "}
        {formatCents(totalCostCents)} cost. That&apos;s an estimate, based on
        what you expect a customer to be worth.
      </>
    ),
  };
}

function focusFor(
  state: Workspace,
  ready: boolean,
  progress: TestProgress | null,
): Focus {
  const active = activeExperiment(state);
  if (!ready)
    return {
      title: "Finish your business setup",
      text: "Add what you charge and what each job costs, so we can work out what a new customer is worth.",
      action: "Open settings",
      href: "/settings",
    };
  if (active && progress) return runningFocus(active, progress);
  if (active)
    return {
      status: "Planned, not started",
      title: `Start ${experimentTitle(active).toLowerCase().replace(active.neighborhoodName.toLowerCase(), active.neighborhoodName)}`,
      text: "Your plan and forecast are saved. Start the test when you're ready to go.",
      action: "Open plan",
      href: `/experiments/${active.id}`,
    };

  const { comparison } = state;
  const alreadyUsed = state.experiments.some(
    ({ createdAt }) => comparison && createdAt >= comparison.createdAt,
  );
  if (comparison && !alreadyUsed && !comparisonIsStale(state))
    return {
      title: "Choose from your comparison",
      text: "You've compared your tests but haven't picked one yet.",
      action: "See recommendation",
      href: "/recommendation",
      second: { action: "Edit tests", href: "/lab" },
    };
  return {
    title: "Know what to test next",
    text: "Pick a marketing idea and we'll walk you through a small test, one question at a time.",
    action: "Start a test",
    href: "/start",
    second: { action: "Compare ideas yourself", href: "/lab" },
    steps: [
      "Pick an idea and an area. We fill in a starting point.",
      "See what it could make, and the most you could lose.",
      "Run it for 30 days and log new customers as they come.",
    ],
  };
}

interface Task {
  icon: LucideIcon;
  title: string;
  text: string;
  href: string;
}

/** Useful next steps that the main panel isn't already asking for. */
function tasksFor(
  state: Workspace,
  coverage: ZoneCoverage[],
  completedCount: number,
): Task[] {
  const { limits, economics } = state.business;
  const untouched = coverage.filter(
    ({ status }) => status === "none" || status === "chosen",
  ).length;
  const tasks: (Task | false)[] = [
    limits.capacityNewCustomers === null && {
      icon: Settings,
      title: "Say how many customers you can take on",
      text: "So we never suggest more than you can handle",
      href: "/settings",
    },
    retentionOf(economics) === null && {
      icon: Clock,
      title: "Add how long customers usually stay",
      text: "Needed for estimates past the first month",
      href: "/settings",
    },
    activeExperiment(state) !== undefined && {
      icon: Scale,
      title: "Line up your next test",
      text:
        state.candidates.length > 0
          ? `${plural(state.candidates.length, "idea")} saved to compare`
          : "Add an idea or two to compare",
      href: "/lab",
    },
    completedCount > 0 && {
      icon: ChartLine,
      title: "See what your results teach you",
      text: `From ${plural(completedCount, "finished test")}`,
      href: "/history",
    },
    {
      icon: MapPinned,
      title: "Find your next area",
      text: `${plural(untouched, "area")} not marketed yet`,
      href: "/neighborhoods",
    },
  ];
  return tasks.filter((task) => task !== false).slice(0, 3);
}

function ProgressBars({
  experiment,
  progress,
}: {
  experiment: Experiment;
  progress: TestProgress;
}) {
  const { day, reach, customers } = progress;
  const isAds = experiment.channel === "digital_ad";
  const amount = isAds ? formatCents : formatNumber;
  return (
    <div className="space-y-4">
      <Progress
        label="Time"
        value={`Day ${Math.min(day, MEASUREMENT_DAYS)} of ${MEASUREMENT_DAYS}`}
        share={day / MEASUREMENT_DAYS}
      />
      {reach.planned !== null && reach.planned > 0 && (
        <Progress
          label={
            {
              flyer: "Homes reached",
              referral: "Offers made",
              digital_ad: "Spent",
            }[experiment.channel]
          }
          value={`${amount(reach.logged)} of ${amount(reach.planned)}`}
          share={reach.logged === null ? null : reach.logged / reach.planned}
        />
      )}
      <Progress
        label="New customers"
        value={`${formatNumber(customers.logged)} so far, ${formatNumber(customers.likely)} likely`}
        share={
          customers.logged === null || customers.likely === 0
            ? null
            : customers.logged / customers.likely
        }
      />
    </div>
  );
}

export function DashboardView() {
  const { state, basePath, dataNote } = useWorkspace();
  const router = useRouter();
  const { business } = state;
  const months = business.limits.rankingMonths ?? 1;
  const worth = customerWorth(business.economics, months);
  const isReady =
    resolveEconomics(business.economics).ok &&
    business.limits.budgetCents !== null;
  const active = activeExperiment(state);
  const progress =
    active?.status === "running" ? testProgress(active, todayIso()) : null;
  const focus = focusFor(state, isReady, progress);

  const completed = finishedExperiments(state).filter(
    ({ status }) => status === "completed",
  );
  const recent = completed.slice(0, 3);
  const points = runningTotal(completed);

  const coverage = useMemo(() => coverageOf(state, mapZones), [state]);
  const statuses = useMemo(
    () =>
      Object.fromEntries(coverage.map(({ zone, status }) => [zone.id, status])),
    [coverage],
  );
  const streets = useMemo(
    () =>
      Object.fromEntries(coverage.map((item) => [item.zone.id, item.streets])),
    [coverage],
  );
  const onMap =
    coverage.find(({ status }) => status === "testing") ??
    coverage.find(({ status }) => status === "chosen") ??
    coverage.find(({ status }) => status === "marketed");
  const tasks = tasksFor(state, coverage, completed.length);

  const chart = points.length > 0 && (
    <>
      <SectionTitle id="total-title" className="mb-3">
        Running total after costs
      </SectionTitle>
      <RunningChart points={points} />
      {points.length < completed.length && (
        <p className="text-sm text-muted">
          {missingNote(completed.length - points.length)}.
        </p>
      )}
    </>
  );
  // Without any area on the map, the chart takes the map's place.
  const isChartInPanel = !onMap && points.length > 0;

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="focus-title"
        className={`grid overflow-hidden rounded-card border border-line bg-surface ${
          onMap || isChartInPanel
            ? "lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] xl:grid-cols-[minmax(0,27rem)_minmax(0,1fr)]"
            : ""
        }`}
      >
        <div className="flex flex-col gap-6 p-5 sm:p-8">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
            <DataLabel />
            {focus.status && (
              <p className="flex items-center gap-2 text-sm font-semibold text-signal">
                <span aria-hidden className="size-2 rounded-full bg-signal" />
                {focus.status}
              </p>
            )}
          </div>
          <div>
            <h1
              id="focus-title"
              className="text-title font-semibold text-balance sm:text-hero"
            >
              {focus.title}
            </h1>
            <p className="mt-3 max-w-prose text-muted">{focus.text}</p>
          </div>
          {active && progress && (
            <ProgressBars experiment={active} progress={progress} />
          )}
          {focus.steps && (
            <ol className="space-y-3 border-t border-line pt-5">
              {focus.steps.map((step, index) => (
                <li key={step} className="flex gap-3">
                  <span
                    aria-hidden
                    className="flex size-6 shrink-0 items-center justify-center rounded-full bg-signal-soft text-sm font-semibold text-signal tabular-nums"
                  >
                    {index + 1}
                  </span>
                  <span className="text-muted">{step}</span>
                </li>
              ))}
            </ol>
          )}
          <div className="mt-auto flex flex-wrap gap-3">
            <ButtonLink href={`${basePath}${focus.href}`}>
              {focus.action}
              <ArrowRight aria-hidden className="size-4" />
            </ButtonLink>
            {focus.second && (
              <ButtonLink
                href={`${basePath}${focus.second.href}`}
                variant="secondary"
              >
                {focus.second.action}
              </ButtonLink>
            )}
          </div>
        </div>
        {onMap && (
          <div className="flex flex-col justify-center gap-2 border-t border-line bg-canvas p-4 sm:p-6 lg:border-t-0 lg:border-l">
            <CityBlocksLazy
              statuses={statuses}
              streets={streets}
              focusId={onMap.zone.id}
              onSelect={(id) =>
                router.push(`${basePath}/neighborhoods?area=${id}`)
              }
            />
            <StatusKey
              hasHeights
              hasStreets
              statuses={["chosen", "testing", "marketed"]}
            />
          </div>
        )}
        {isChartInPanel && (
          <div className="border-t border-line p-5 sm:p-8 lg:border-t-0 lg:border-l">
            {chart}
          </div>
        )}
      </section>

      {dataNote && <Alert title="About these numbers">{dataNote}</Alert>}

      {completed.length > 0 ? (
        <ResultMetrics completed={completed} />
      ) : (
        <MetricStrip label="Your limits">
          <Metric
            label="Marketing budget"
            value={formatCents(business.limits.budgetCents)}
            note="Most you'd spend on one test"
          />
          <Metric
            label="Value of a new customer"
            value={formatCents(worth)}
            note={`First ${periodText(months)}, after direct costs`}
          />
          <Metric
            label="Room for new customers"
            value={formatNumber(business.limits.capacityNewCustomers)}
            note="In 30 days"
          />
          <Metric
            label="Measurement period"
            value={`${MEASUREMENT_DAYS} days`}
            note="How long each test runs"
          />
        </MetricStrip>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        {chart && !isChartInPanel ? (
          <Card labelledBy="total-title">{chart}</Card>
        ) : (
          <RecentResults recent={recent} />
        )}
        <Card labelledBy="next-title">
          <SectionTitle id="next-title">Up next</SectionTitle>
          <ul className="mt-2 divide-y divide-line">
            {tasks.map(({ icon: Icon, title, text, href }) => (
              <li key={title}>
                <Link
                  href={`${basePath}${href}`}
                  className="group flex min-h-16 items-center gap-3.5 rounded-button py-3"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-button bg-signal-soft text-signal">
                    <Icon aria-hidden className="size-[1.125rem]" />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-medium group-hover:text-signal">
                      {title}
                    </span>
                    <span className="block text-sm text-muted">{text}</span>
                  </span>
                  <ArrowRight
                    aria-hidden
                    className="ml-auto size-4 shrink-0 text-muted"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {chart && !isChartInPanel && <RecentResults recent={recent} />}
    </div>
  );
}

function RecentResults({ recent }: { recent: Experiment[] }) {
  const { basePath } = useWorkspace();
  return (
    <Card labelledBy="recent-title">
      <SectionTitle id="recent-title">Recent results</SectionTitle>
      {recent.length === 0 ? (
        <div className="mt-4">
          <EmptyState title="No finished tests yet">
            When you finish a test, you&apos;ll see how it compared with the
            forecast here.
          </EmptyState>
        </div>
      ) : (
        <>
          <ul className="mt-2 divide-y divide-line">
            {recent.map((experiment) => {
              const { actual, comparison } = netOutcome(experiment);
              return (
                <li key={experiment.id}>
                  <Link
                    href={`${basePath}/experiments/${experiment.id}`}
                    className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-button py-3 hover:bg-canvas"
                  >
                    <span>
                      <span className="block font-medium">
                        {experimentTitle(experiment)}
                      </span>
                      <span className="text-sm text-muted">
                        Finished {formatDate(experiment.endDate)} ·{" "}
                        {experiment.result?.payingCustomers == null
                          ? "customers unknown"
                          : plural(
                              experiment.result.payingCustomers,
                              "new customer",
                            )}
                      </span>
                    </span>
                    <span className="sm:text-right">
                      <span className="block font-semibold">
                        <span className="font-normal text-muted">
                          Actual net
                        </span>{" "}
                        {formatCents(actual)}
                      </span>
                      {comparison && (
                        <span className="text-sm text-muted">
                          {COMPARISON_TEXT[comparison]}
                        </span>
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <Link
            href={`${basePath}/history`}
            className="mt-2 inline-flex min-h-11 items-center text-signal underline-offset-4 hover:underline"
          >
            View all results
          </Link>
        </>
      )}
    </Card>
  );
}
