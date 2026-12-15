"use client";

import { Printer } from "lucide-react";
import Link from "next/link";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, EmptyState, SectionTitle } from "@/components/ui/display";
import { PageHeader } from "@/components/workspace/page-header";
import { useWorkspace } from "@/components/workspace/workspace-context";
import { DEFAULT_CONFIG, type Channel } from "@/lib/engine";
import { formatCents, formatDate, formatNumber, plural } from "@/lib/format";
import { CHANNEL_LABEL, LEARNING_EXCLUSION_TEXT } from "@/lib/labels";
import {
  activeExperiment,
  evidenceFor,
  finishedExperiments,
} from "@/lib/workspace/selectors";
import { runningTotal, totalsOf } from "@/lib/workspace/totals";
import type { Experiment } from "@/lib/workspace/types";
import {
  COMPARISON_TEXT,
  StatusBadge,
  experimentTitle,
  netOutcome,
} from "./experiment-bits";
import { ChannelCosts, ResultMetrics, missingNote } from "./results-summary";
import { RunningChart } from "./running-chart";

const linkClass =
  "inline-flex min-h-11 items-center font-semibold text-signal underline-offset-4 hover:underline print:min-h-0";

/** The whole row of numbers for one test. Narrow screens tuck some under its name. */
function ResultRow({
  experiment,
  href,
}: {
  experiment: Experiment;
  href: string;
}) {
  const { status, startDate, endDate, result, forecast } = experiment;
  const { actual, comparison } = netOutcome(experiment);
  const { base } = forecast.evaluation.scenarios;
  const isDone = status === "completed";
  const outcome = comparison && COMPARISON_TEXT[comparison];
  return (
    <tr className="border-t border-line align-top">
      <th scope="row" className="py-3 pr-3 text-left font-normal">
        <Link href={href} className={linkClass}>
          {experimentTitle(experiment)}
        </Link>
        <span className="block text-sm text-muted">
          {startDate
            ? `${formatDate(startDate)} to ${formatDate(endDate)}`
            : "Cancelled before it started"}
        </span>
        <span className="block text-sm text-muted sm:hidden">
          {isDone && `Forecast ${formatCents(base.netCents)}. ${outcome ?? ""}`}
        </span>
        {!isDone && (
          <span className="mt-2 block">
            <StatusBadge status={status} />
          </span>
        )}
      </th>
      <td className="hidden px-3 py-5 print:py-3 text-right sm:table-cell">
        {isDone ? formatCents(base.netCents) : <NotYet />}
      </td>
      <td
        className={`py-5 print:py-3 pl-3 text-right font-semibold sm:px-3 ${
          isDone && actual !== null && actual < 0 ? "text-danger-text" : ""
        }`}
      >
        {isDone ? formatCents(actual) : <NotYet />}
      </td>
      <td className="py-5 print:py-3 pl-3 text-right sm:px-3">
        {isDone ? formatNumber(result?.payingCustomers ?? null) : <NotYet />}
      </td>
      <td className="hidden py-5 print:py-3 pl-3 sm:table-cell">{outcome ?? <NotYet />}</td>
    </tr>
  );
}

/** All finished tests in one sentence, before any numbers. */
function PlainSummary({ completed }: { completed: Experiment[] }) {
  const { net, madeMoney } = totalsOf(completed);
  const best = completed
    .map((experiment) => ({ experiment, actual: netOutcome(experiment).actual }))
    .filter(({ actual }) => actual !== null && actual > 0)
    .sort((a, b) => b.actual! - a.actual!)[0];
  return (
    <Card labelledBy="plain-title">
      <h2 id="plain-title" className="text-title font-semibold">
        {net.total === null
          ? "We can't add up your results yet"
          : net.total > 0
            ? `So far, your tests made ${formatCents(net.total)} after costs`
            : net.total < 0
              ? `So far, your tests are down ${formatCents(-net.total)} after costs`
              : "So far, your tests have broken even"}
      </h2>
      <p className="mt-1 max-w-prose text-muted">
        {madeMoney.of > 0 &&
          `${madeMoney.count} of ${plural(madeMoney.of, "test")} paid off. `}
        {best &&
          `Your best was ${experimentTitle(best.experiment)}, at ${formatCents(best.actual)}. `}
        {missingNote(net.missing) && `${missingNote(net.missing)}.`}
      </p>
    </Card>
  );
}

export function HistoryView() {
  const { state, basePath, dataNote, guided } = useWorkspace();
  const finished = finishedExperiments(state);
  const completed = finished.filter(({ status }) => status === "completed");
  const active = activeExperiment(state);
  const points = runningTotal(completed);
  const channels = (Object.keys(CHANNEL_LABEL) as Channel[]).filter((channel) =>
    completed.some((experiment) => experiment.channel === channel),
  );
  const { minQualifyingResults } = DEFAULT_CONFIG.learning;

  return (
    <>
      <PageHeader
        title="Results"
        action={
          completed.length > 0 && (
            <Button
              variant="secondary"
              className="print:hidden"
              onClick={() => window.print()}
            >
              <Printer aria-hidden className="size-4" />
              Print report
            </Button>
          )
        }
      >
        What you expected, what happened, and what we can learn from it.
      </PageHeader>

      <p className="mb-4 hidden print:block">
        <strong>{state.business.name || "Marketing results"}</strong>. Report
        made with SignalQuest AI. {dataNote}
      </p>

      <div className="space-y-6 print:space-y-4">
        {active && (
          <Card labelledBy="current-title" className="print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <SectionTitle id="current-title">Current test</SectionTitle>
              <StatusBadge status={active.status} />
            </div>
            <p className="mt-1">
              <Link
                href={`${basePath}/experiments/${active.id}`}
                className={linkClass}
              >
                {experimentTitle(active)}
              </Link>
            </p>
          </Card>
        )}

        {finished.length === 0 ? (
          <EmptyState
            title="No results yet"
            action={
              !active &&
              (guided ? (
                <ButtonLink href={`${basePath}/start`}>Start a test</ButtonLink>
              ) : (
                <ButtonLink href={`${basePath}/lab`}>Compare tests</ButtonLink>
              ))
            }
          >
            Results appear here once you finish a test.
          </EmptyState>
        ) : (
          <>
            {guided && completed.length > 0 && (
              <PlainSummary completed={completed} />
            )}
            {completed.length > 0 && <ResultMetrics completed={completed} />}

            {points.length > 0 && (
              <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] print:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                <Card labelledBy="total-title">
                  <SectionTitle id="total-title" className="mb-3">
                    Running total after costs
                  </SectionTitle>
                  <RunningChart points={points} />
                  {points.length < completed.length && (
                    <p className="text-sm text-muted">
                      {missingNote(completed.length - points.length)}.
                    </p>
                  )}
                </Card>
                <Card labelledBy="cost-title">
                  <SectionTitle id="cost-title" className="mb-4">
                    Marketing cost per new customer
                  </SectionTitle>
                  <ChannelCosts completed={completed} />
                </Card>
              </div>
            )}

            <Card labelledBy="past-title">
              <SectionTitle id="past-title">Past tests</SectionTitle>
              <table className="mt-2 w-full">
                <thead>
                  <tr className="text-sm text-muted [&>th]:py-2 [&>th]:font-medium">
                    <th scope="col" className="text-left">
                      Test
                    </th>
                    <th
                      scope="col"
                      className="hidden px-3 text-right sm:table-cell"
                    >
                      Likely net (forecast)
                    </th>
                    <th scope="col" className="pl-3 text-right sm:px-3">
                      Actual net
                    </th>
                    <th scope="col" className="pl-3 text-right sm:px-3">
                      New customers
                    </th>
                    <th
                      scope="col"
                      className="hidden pl-3 text-left sm:table-cell"
                    >
                      How it compared
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {finished.map((experiment) => (
                    <ResultRow
                      key={experiment.id}
                      experiment={experiment}
                      href={`${basePath}/experiments/${experiment.id}`}
                    />
                  ))}
                </tbody>
              </table>
            </Card>

            {channels.length > 0 && (
              <Card labelledBy="learning-title">
                <SectionTitle id="learning-title">
                  What we can learn from
                </SectionTitle>
                <p className="mt-1 max-w-prose text-muted print:hidden">
                  Good results shape the estimates we suggest for your next
                  test. We leave a result out if we can&apos;t trust what it
                  measured.
                </p>
                <ul className="mt-4 divide-y divide-line border-t border-line">
                  {channels.map((channel) => {
                    const { used, excluded } = evidenceFor(state, channel);
                    const left = excluded.filter(({ experimentId }) =>
                      completed.some(({ id }) => id === experimentId),
                    );
                    return (
                      <li key={channel} className="py-3 print:py-1.5">
                        <p>
                          <span className="font-medium">
                            {CHANNEL_LABEL[channel]}:
                          </span>{" "}
                          {plural(used.length, "result")} used
                          {left.length > 0 && `, ${left.length} left out`}
                          {used.length > 0 &&
                            used.length < minQualifyingResults &&
                            " (limited evidence)"}
                        </p>
                        {left.map(({ experimentId, reasons }) => {
                          const experiment = completed.find(
                            ({ id }) => id === experimentId,
                          )!;
                          return (
                            <p
                              key={experimentId}
                              className="text-sm text-muted"
                            >
                              Left out {experimentTitle(experiment)}:{" "}
                              {reasons
                                .map(
                                  (reason) => LEARNING_EXCLUSION_TEXT[reason],
                                )
                                .join(" ")}
                            </p>
                          );
                        })}
                      </li>
                    );
                  })}
                </ul>
              </Card>
            )}
          </>
        )}
      </div>
    </>
  );
}

/** A dash on screen. Screen readers say what it means instead of "dash". */
function NotYet() {
  return (
    <>
      <span aria-hidden>—</span>
      <span className="sr-only">Not finished yet</span>
    </>
  );
}
