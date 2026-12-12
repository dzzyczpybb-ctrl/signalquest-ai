"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import {
  Alert,
  Card,
  EmptyState,
  SectionTitle,
  Stat,
} from "@/components/ui/display";
import { PageHeader } from "@/components/workspace/page-header";
import { useWorkspace } from "@/components/workspace/workspace-context";
import { contributionOverMonths, resolveEconomics } from "@/lib/engine";
import { formatCents, formatDate, plural, todayIso } from "@/lib/format";
import { CHANNEL_LABEL } from "@/lib/labels";
import {
  MEASUREMENT_DAYS,
  activeExperiment,
  comparisonIsStale,
  daysRun,
  finishedExperiments,
} from "@/lib/workspace/selectors";
import type { Workspace } from "@/lib/workspace/types";
import {
  COMPARISON_TEXT,
  StatusBadge,
  experimentTitle,
  netOutcome,
} from "./experiment-bits";

interface NextStep {
  title: string;
  text: ReactNode;
  action: string;
  href: string;
}

function nextStep(state: Workspace, ready: boolean): NextStep {
  const active = activeExperiment(state);
  if (!ready)
    return {
      title: "Finish your business setup",
      text: "Add what you charge and what each job costs, so we can work out what a new customer is worth.",
      action: "Open settings",
      href: "/settings",
    };
  if (active?.status === "planned")
    return {
      title: `Start ${experimentTitle(active)}`,
      text: "Your plan and forecast are saved. Start the test when you're ready to go.",
      action: "Open plan",
      href: `/experiments/${active.id}`,
    };
  if (active) {
    const day = daysRun(active.startDate, todayIso()) ?? 1;
    const isOver = day > MEASUREMENT_DAYS;
    return {
      title: isOver
        ? `Wrap up ${experimentTitle(active)}`
        : `${experimentTitle(active)} is running`,
      text: isOver
        ? `The ${MEASUREMENT_DAYS} days are up. Add your final results to see how it compares with the forecast.`
        : `Day ${Math.max(day, 1)} of ${MEASUREMENT_DAYS}. Log each shift while it's fresh.`,
      action: "Log results",
      href: `/experiments/${active.id}/log`,
    };
  }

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
    };
  return {
    title: "Your next decision",
    text: "Compare referrals, flyers and digital ads before spending.",
    action: "Compare experiments",
    href: "/lab",
  };
}

export function DashboardView() {
  const { state, basePath, dataNote } = useWorkspace();
  const { business } = state;
  const economics = resolveEconomics(business.economics);
  const perCustomer = economics.ok
    ? contributionOverMonths(economics.value, 1)
    : null;
  const step = nextStep(state, economics.ok && business.limits.budgetCents !== null);
  const active = activeExperiment(state);
  const recent = finishedExperiments(state)
    .filter(({ status }) => status === "completed")
    .slice(0, 3);

  return (
    <>
      <PageHeader title="Dashboard">Know what to test next.</PageHeader>

      <div className="space-y-6">
        <Card labelledBy="next-step" className="sm:p-8">
          <SectionTitle id="next-step">{step.title}</SectionTitle>
          <p className="mt-1 max-w-prose text-muted">{step.text}</p>
          <ButtonLink href={`${basePath}${step.href}`} className="mt-5">
            {step.action}
            <ArrowRight aria-hidden className="size-4" />
          </ButtonLink>
        </Card>

        {dataNote && <Alert title="About these numbers">{dataNote}</Alert>}

        <dl className="grid gap-4 sm:grid-cols-3">
          <Card as="div">
            <Stat
              label="Marketing budget"
              value={formatCents(business.limits.budgetCents)}
              note="Most you'd spend on one test"
            />
          </Card>
          <Card as="div">
            <Stat
              label="Value of a new customer"
              value={formatCents(
                perCustomer === null ? null : Math.round(perCustomer),
              )}
              note="First 30 days, after direct costs"
            />
          </Card>
          <Card as="div">
            <Stat
              label="Measurement period"
              value={`${MEASUREMENT_DAYS} days`}
              note="How long each test runs"
            />
          </Card>
        </dl>

        {active && (
          <Card labelledBy="active-title">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SectionTitle id="active-title">Current experiment</SectionTitle>
              <StatusBadge status={active.status} />
            </div>
            <p className="mt-1 font-medium text-signal">
              {experimentTitle(active)}
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Stat
                label="Marketing spend"
                value={formatCents(active.forecast.marketingSpendCents)}
              />
              <Stat
                label="Likely net"
                value={formatCents(
                  active.forecast.evaluation.scenarios.base.netCents,
                )}
                note="30-day estimate"
              />
              <Stat
                label="Low case"
                value={formatCents(
                  active.forecast.evaluation.scenarios.low.netCents,
                )}
                note="30-day estimate"
              />
            </dl>
            <Link
              href={`${basePath}/experiments/${active.id}`}
              className="mt-4 inline-flex min-h-11 items-center text-signal underline-offset-4 hover:underline"
            >
              View plan
            </Link>
          </Card>
        )}

        <Card labelledBy="recent-title">
          <SectionTitle id="recent-title">Recent results</SectionTitle>
          {recent.length === 0 ? (
            <div className="mt-4">
              <EmptyState title="No completed experiments yet">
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
                            {CHANNEL_LABEL[experiment.channel]} in{" "}
                            {experiment.neighborhoodName}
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
                        <span className="text-right">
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
      </div>
    </>
  );
}
