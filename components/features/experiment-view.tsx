"use client";

import { Printer, TrendingDown, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { FlyerCard } from "@/components/scans/flyer-card";
import { FlyerSheet } from "@/components/scans/flyer-sheet";
import { useFlyer } from "@/components/scans/use-flyer";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import {
  Alert,
  Card,
  EmptyState,
  SectionTitle,
  Stat,
} from "@/components/ui/display";
import { TextField } from "@/components/ui/fields";
import { PageHeader } from "@/components/workspace/page-header";
import { useWorkspace } from "@/components/workspace/workspace-context";
import { measuredNet, observedCac } from "@/lib/engine";
import { findIdea } from "@/lib/ideas/catalog";
import {
  UNKNOWN,
  formatCents,
  formatDate,
  formatNumber,
  plural,
  todayIso,
} from "@/lib/format";
import { ATTRIBUTION_LABEL, EXPOSURE_LABEL } from "@/lib/labels";
import { totalScans } from "@/lib/scans/shared";
import { MEASUREMENT_DAYS, daysRun, retentionOf } from "@/lib/workspace/selectors";
import type { Experiment } from "@/lib/workspace/types";
import { AiWording } from "./ai-wording";
import { Projections, ShortTermDetails } from "./evaluation-details";
import { StatusBadge, experimentTitle, netOutcome } from "./experiment-bits";
import { PlanSheet } from "./plan-sheet";
import { RangeBar, RangeLegend } from "./range-bar";

function CancelButton({ experiment }: { experiment: Experiment }) {
  const { dispatch } = useWorkspace();
  return (
    <ConfirmButton
      variant="secondary"
      title="Cancel this test?"
      message="It will stay in your history, but you can't restart it and we won't learn from it."
      confirmLabel="Cancel test"
      confirmVariant="danger"
      onConfirm={() =>
        dispatch({
          type: "cancelExperiment",
          id: experiment.id,
          date: todayIso(),
        })
      }
    >
      Cancel test
    </ConfirmButton>
  );
}

function StartCard({ experiment }: { experiment: Experiment }) {
  const { dispatch } = useWorkspace();
  const today = todayIso();
  const [date, setDate] = useState(today);
  const error = !date
    ? "Choose a date."
    : date > today
      ? "Choose today or an earlier date."
      : undefined;

  return (
    <Card labelledBy="start-title">
      <SectionTitle id="start-title">Ready to start?</SectionTitle>
      <p className="mt-1 max-w-prose text-muted">
        You run the test yourself. We&apos;ll measure it for {MEASUREMENT_DAYS}{" "}
        days from the start date.
      </p>
      <div className="mt-4 max-w-xs">
        <TextField
          label="Start date"
          type="date"
          value={date}
          max={today}
          error={error}
          onChange={(event) => setDate(event.target.value)}
        />
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button
          disabled={Boolean(error)}
          onClick={() =>
            dispatch({ type: "startExperiment", id: experiment.id, date })
          }
        >
          Start test
        </Button>
        <CancelButton experiment={experiment} />
      </div>
    </Card>
  );
}

function RunningCard({ experiment }: { experiment: Experiment }) {
  const { basePath } = useWorkspace();
  const day = Math.max(daysRun(experiment.startDate, todayIso()) ?? 1, 1);
  return (
    <Card labelledBy="running-title">
      <SectionTitle id="running-title">
        {day > MEASUREMENT_DAYS
          ? `The ${MEASUREMENT_DAYS} days are up`
          : `Day ${day} of ${MEASUREMENT_DAYS}`}
      </SectionTitle>
      <p className="mt-1 max-w-prose text-muted">
        {`${experiment.shifts.length === 0 ? "You haven't logged anything yet." : `You've logged ${plural(experiment.shifts.length, "day")}.`} ${day > MEASUREMENT_DAYS ? "Finish the test to see how it did." : "Tap Log results each day you work on it, then finish the test at the end."}`}
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <ButtonLink href={`${basePath}/experiments/${experiment.id}/log`}>
          Log results
        </ButtonLink>
        <CancelButton experiment={experiment} />
      </div>
    </Card>
  );
}

function OutcomeCard({
  experiment,
  scans,
}: {
  experiment: Experiment;
  /** Scans of the flyer's code, when it had one. */
  scans: { total: number; isSimulated: boolean } | null;
}) {
  const { result, forecast, channel } = experiment;
  if (!result) return null;
  const { actual, comparison } = netOutcome(experiment);
  const { low, base, high } = forecast.evaluation.scenarios;
  const net = measuredNet(forecast.evaluation);

  const netBar = (
    <RangeBar
      label="Net after costs"
      money
      low={net.low}
      base={net.base}
      high={net.high}
      actual={actual}
    />
  );
  const customerBar = (
    <RangeBar
      label="New customers"
      low={low.customers}
      base={base.customers}
      high={high.customers}
      actual={result.payingCustomers}
    />
  );
  const numbers = (
    <>
      <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-6 lg:grid-cols-4">
        <Stat label="Revenue" value={formatCents(result.revenueCents)} />
        <Stat label="Direct costs" value={formatCents(result.directCostsCents)} />
        <Stat
          label="Marketing spend"
          value={formatCents(result.marketingSpendCents)}
          note={`Planned ${formatCents(forecast.marketingSpendCents)}`}
        />
        <Stat
          label="Extra costs"
          value={formatCents(result.extraCostsCents)}
          note={`Planned ${formatCents(forecast.extraCostsCents)}`}
        />
        <Stat label="Enquiries" value={formatNumber(result.leads)} />
        {channel !== "digital_ad" && (
          <Stat
            label={EXPOSURE_LABEL[channel]}
            value={formatNumber(result.exposure)}
            note={`Planned ${formatNumber(forecast.plannedExposure)}`}
          />
        )}
        {scans && (
          <Stat
            label="Flyer code scans"
            value={formatNumber(scans.total)}
            note={scans.isSimulated ? "Made up, in this demo" : "Not customers"}
          />
        )}
        <Stat
          label="Marketing spend per new customer"
          value={
            result.payingCustomers === 0
              ? "No customers"
              : formatCents(observedCac(result))
          }
        />
      </dl>
      <p className="mt-4 text-muted">
        How customers were matched to this test:{" "}
        {result.attribution
          ? ATTRIBUTION_LABEL[result.attribution].toLowerCase()
          : UNKNOWN.toLowerCase()}
        .
      </p>
      {result.notes && <p className="mt-2 text-muted">Notes: {result.notes}</p>}
    </>
  );

  const paid = actual !== null && actual > 0;
  const Icon = paid ? TrendingUp : TrendingDown;
  return (
    <Card
      labelledBy="outcome-title"
      className={paid ? "border-signal!" : "border-gold!"}
    >
      {actual !== null && (
        <p
          className={`flex items-center gap-2 font-medium ${paid ? "text-signal" : "text-warning-text"}`}
        >
          <Icon aria-hidden className="size-5" />
          {paid ? "It paid off" : actual === 0 ? "It broke even" : "It didn't pay off"}
        </p>
      )}
      <h2 id="outcome-title" className="mt-1 text-title font-semibold">
        {actual === null
          ? "We can't work out what it made"
          : actual > 0
            ? `You made ${formatCents(actual)} after costs`
            : actual < 0
              ? `You're down ${formatCents(-actual)} after costs`
              : "You got back what you spent"}
      </h2>
      <p className="mt-1 max-w-prose text-muted">
        {actual === null
          ? "Some amounts are unknown. "
          : comparison === "below"
            ? "That's less than you expected. "
            : comparison === "above"
              ? "That's better than you expected. "
              : "That's about what you expected. "}
        {result.payingCustomers === null
          ? "The number of new customers is unknown."
          : `${plural(result.payingCustomers, "new customer")}, where you expected about ${formatNumber(base.customers)}.`}
      </p>
      <div className="mt-5 max-w-xl">{netBar}</div>
      <details className="mt-5 border-t border-line pt-3">
        <summary className="flex min-h-11 cursor-pointer items-center font-medium text-signal">
          See all the numbers
        </summary>
        <div className="mt-3 flex justify-end">
          <RangeLegend />
        </div>
        <div className="mt-3 max-w-xl">{customerBar}</div>
        {numbers}
      </details>
    </Card>
  );
}

export function ExperimentView({
  id,
  canWrite = false,
}: {
  id: string;
  /** True when an AI is set up to write wording for the test. */
  canWrite?: boolean;
}) {
  const { state, basePath, scans } = useWorkspace();
  const experiment = state.experiments.find((item) => item.id === id);
  const hasFlyer =
    experiment !== undefined &&
    experiment.channel !== "digital_ad" &&
    experiment.status !== "cancelled";
  const flyer = useFlyer(id, false, hasFlyer);
  const [sheet, setSheet] = useState<"plan" | "flyer">("plan");
  useEffect(() => {
    const back = () => setSheet("plan");
    window.addEventListener("afterprint", back);
    return () => window.removeEventListener("afterprint", back);
  }, []);
  const print = (next: "plan" | "flyer") => {
    flushSync(() => setSheet(next));
    window.print();
  };

  if (!experiment)
    return (
      <>
        <PageHeader title="Experiment plan" />
        <EmptyState
          title="We can't find that test"
          action={
            <ButtonLink href={`${basePath}/history`}>View all results</ButtonLink>
          }
        >
          The link may be old, or the test may have been removed.
        </EmptyState>
      </>
    );

  const { status, forecast, startDate, endDate, promoCode, channel } = experiment;
  const days = daysRun(startDate, endDate);
  const idea = findIdea(forecast.idea);
  const isLive = status === "planned" || status === "running";
  const link = flyer.state.status === "ready" ? flyer.state.link : null;

  return (
    <>
      {isLive &&
        (sheet === "flyer" && link ? (
          <FlyerSheet experiment={experiment} business={state.business} link={link} />
        ) : (
          <PlanSheet experiment={experiment} idea={idea} />
        ))}
      <div className={isLive ? "print:hidden" : undefined}>
        <PageHeader
          title={experimentTitle(experiment)}
          action={
            isLive && (
              <Button variant="secondary" onClick={() => print("plan")}>
                <Printer aria-hidden className="size-4" />
                Print this plan
              </Button>
            )
          }
        />
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={status} />
            <p className="text-muted">
              {startDate === null
                ? "Not started"
                : endDate === null
                  ? `Started ${formatDate(startDate)}`
                  : `${formatDate(startDate)} to ${formatDate(endDate)}, ${plural(days!, "day")}`}
            </p>
          </div>

          {status === "planned" && <StartCard experiment={experiment} />}
          {status === "running" && <RunningCard experiment={experiment} />}
          {status === "completed" && (
            <>
              {days !== null && days < MEASUREMENT_DAYS && (
                <Alert tone="warning">
                  This ran for less than {MEASUREMENT_DAYS} days, so it may have
                  missed customers who signed up later.
                </Alert>
              )}
              <OutcomeCard
                experiment={experiment}
                scans={
                  link && scans
                    ? { total: totalScans(link.days), isSimulated: scans.isSimulated }
                    : null
                }
              />
            </>
          )}
          {status === "cancelled" && (
            <Alert>
              You cancelled this test, so it isn&apos;t used in any estimates.
            </Alert>
          )}

          {idea && (status === "planned" || status === "running") && (
            <Card labelledBy="how-title">
              <SectionTitle id="how-title">How to run it</SectionTitle>
              <ol className="mt-3 max-w-prose list-decimal space-y-1 pl-5">
                {idea.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </Card>
          )}

          {isLive && hasFlyer && (
            <FlyerCard
              experiment={experiment}
              state={flyer.state}
              onChange={flyer.replace}
              onPrint={() => print("flyer")}
            />
          )}

          {canWrite && (status === "planned" || status === "running") && (
            <AiWording
              experiment={experiment}
              businessName={state.business.name}
              serviceType={state.business.serviceType}
            />
          )}

          <Card labelledBy="measure-title">
            <SectionTitle id="measure-title">How to measure it</SectionTitle>
            <p className="mt-1 max-w-prose text-muted">
              {idea
                ? idea.measure
                : "Ask every new customer for this code, or ask how they heard about you."}{" "}
              If you can&apos;t tell which customers came from this test, we
              won&apos;t learn from it.
            </p>
            <p className="mt-3">
              Promo code{" "}
              <strong className="rounded-button bg-signal-soft px-3 py-1 text-section tracking-wide text-signal">
                {promoCode}
              </strong>
            </p>
          </Card>

          <Card labelledBy="forecast-title">
            <SectionTitle id="forecast-title">Saved forecast</SectionTitle>
            <p className="mt-1 max-w-prose text-muted">
              Locked when you saved the plan, so you can compare it fairly later.{" "}
              {formatCents(forecast.marketingSpendCents)} marketing and{" "}
              {formatCents(forecast.extraCostsCents)} extra costs
              {channel !== "digital_ad" &&
                `, reaching ${formatNumber(forecast.plannedExposure)}`}
              .
            </p>
            <div className="mt-4 grid gap-6 lg:grid-cols-2">
              <ShortTermDetails evaluation={forecast.evaluation} />
              <Projections
                evaluation={forecast.evaluation}
                retentionMonths={retentionOf(forecast.economics)}
              />
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
