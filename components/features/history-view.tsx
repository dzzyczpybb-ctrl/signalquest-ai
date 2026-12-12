"use client";

import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import {
  Card,
  EmptyState,
  SectionTitle,
  Stat,
} from "@/components/ui/display";
import { PageHeader } from "@/components/workspace/page-header";
import { useWorkspace } from "@/components/workspace/workspace-context";
import { DEFAULT_CONFIG, type Channel } from "@/lib/engine";
import { formatCents, formatDate, formatNumber, plural } from "@/lib/format";
import { CHANNEL_LABEL, LEARNING_EXCLUSION_TEXT } from "@/lib/labels";
import {
  activeExperiment,
  evidenceFor,
  finishedExperiments,
  knownTotal,
} from "@/lib/workspace/selectors";
import type { Experiment } from "@/lib/workspace/types";
import {
  COMPARISON_TEXT,
  StatusBadge,
  experimentTitle,
  netOutcome,
} from "./experiment-bits";

const linkClass =
  "inline-flex min-h-11 items-center font-semibold text-signal underline-offset-4 hover:underline";

/** Says how many tests a total leaves out. */
const missingNote = ({ total, missing }: ReturnType<typeof knownTotal>) =>
  total !== null && missing > 0
    ? `Not counting ${plural(missing, "test")} with unknowns`
    : undefined;

function ResultItem({
  experiment,
  href,
}: {
  experiment: Experiment;
  href: string;
}) {
  const { actual, comparison } = netOutcome(experiment);
  const { base } = experiment.forecast.evaluation.scenarios;
  return (
    <Card as="li">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3>
          <Link href={href} className={linkClass}>
            {experimentTitle(experiment)}
          </Link>
        </h3>
        <StatusBadge status={experiment.status} />
      </div>
      <p className="text-sm text-muted">
        {experiment.startDate
          ? `${formatDate(experiment.startDate)} to ${formatDate(experiment.endDate)}`
          : "Cancelled before it started"}
      </p>
      {experiment.status === "completed" && (
        <>
          <dl className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <Stat label="Likely net" value={formatCents(base.netCents)} note="Forecast" />
            <Stat label="Actual net" value={formatCents(actual)} note="Measured" />
            <Stat label="Likely customers" value={formatNumber(base.customers)} note="Forecast" />
            <Stat
              label="New customers"
              value={formatNumber(experiment.result?.payingCustomers ?? null)}
              note="Measured"
            />
          </dl>
          {comparison && (
            <p className="mt-3 text-muted">{COMPARISON_TEXT[comparison]}</p>
          )}
        </>
      )}
    </Card>
  );
}

export function HistoryView() {
  const { state, basePath } = useWorkspace();
  const finished = finishedExperiments(state);
  const completed = finished.filter(({ status }) => status === "completed");
  const active = activeExperiment(state);
  const customers = knownTotal(
    completed.map(({ result }) => result?.payingCustomers ?? null),
  );
  const net = knownTotal(
    completed.map((experiment) => netOutcome(experiment).actual),
  );
  const channels = (Object.keys(CHANNEL_LABEL) as Channel[]).filter((channel) =>
    completed.some((experiment) => experiment.channel === channel),
  );
  const { minQualifyingResults } = DEFAULT_CONFIG.learning;

  return (
    <>
      <PageHeader title="Results & History">
        What you expected, what happened, and what we can learn from it.
      </PageHeader>

      <div className="space-y-6">
        {active && (
          <Card labelledBy="current-title">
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
              !active && (
                <ButtonLink href={`${basePath}/lab`}>Compare experiments</ButtonLink>
              )
            }
          >
            Results appear here once you finish a test.
          </EmptyState>
        ) : (
          <>
            {completed.length > 0 && (
              <dl className="grid gap-4 sm:grid-cols-3">
                <Card as="div">
                  <Stat label="Tests completed" value={completed.length} />
                </Card>
                <Card as="div">
                  <Stat
                    label="New customers"
                    value={formatNumber(customers.total)}
                    note={missingNote(customers)}
                  />
                </Card>
                <Card as="div">
                  <Stat
                    label="Actual net, all tests"
                    value={formatCents(net.total)}
                    note={missingNote(net) ?? "During the tests, after costs"}
                  />
                </Card>
              </dl>
            )}

            {channels.length > 0 && (
              <Card labelledBy="learning-title">
                <SectionTitle id="learning-title">
                  What we can learn from
                </SectionTitle>
                <p className="mt-1 max-w-prose text-muted">
                  Good results shape the suggestions in the Experiment Lab. We
                  leave a result out if we can&apos;t trust what it measured.
                </p>
                <ul className="mt-4 divide-y divide-line border-t border-line">
                  {channels.map((channel) => {
                    const { used, excluded } = evidenceFor(state, channel);
                    const left = excluded.filter(({ experimentId }) =>
                      completed.some(({ id }) => id === experimentId),
                    );
                    return (
                      <li key={channel} className="py-3">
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
                            <p key={experimentId} className="text-sm text-muted">
                              Left out {experimentTitle(experiment)}:{" "}
                              {reasons
                                .map((reason) => LEARNING_EXCLUSION_TEXT[reason])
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

            <section aria-labelledby="past-title">
              <SectionTitle id="past-title">Past tests</SectionTitle>
              <ul className="mt-4 space-y-4">
                {finished.map((experiment) => (
                  <ResultItem
                    key={experiment.id}
                    experiment={experiment}
                    href={`${basePath}/experiments/${experiment.id}`}
                  />
                ))}
              </ul>
            </section>
          </>
        )}
      </div>
    </>
  );
}
