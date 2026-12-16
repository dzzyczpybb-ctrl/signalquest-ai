"use client";

import { CirclePause, ThumbsUp } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import {
  Alert,
  Card,
  EmptyState,
  SectionTitle,
  Stat,
} from "@/components/ui/display";
import { PageHeader } from "@/components/workspace/page-header";
import { useWorkspace } from "@/components/workspace/workspace-context";
import type { Candidate, Evaluation, RankedCandidate } from "@/lib/engine";
import { formatCents, plural } from "@/lib/format";
import { newId, newPromoCode } from "@/lib/id";
import {
  CHANNEL_LABEL,
  exclusionText,
  periodAdjective,
  periodText,
} from "@/lib/labels";
import {
  activeExperiment,
  candidateErrors,
  comparisonIsStale,
  retentionOf,
} from "@/lib/workspace/selectors";
import { AiExplain } from "./ai-explain";
import { RankedBars } from "./ranked-bars";
import { SideBySide } from "./side-by-side";
import { WhatIfPanel } from "./what-if-panel";
import { Projections, ShortTermDetails } from "./evaluation-details";

/** The longest projection that makes money in the likely case, if any does. */
function laterProfit({ projections, rankingMonths = 1 }: Evaluation) {
  return projections.findLast(
    ({ months, netCents }) => months > rankingMonths && (netCents.base ?? 0) > 0,
  );
}

function SavePlanButton({
  item,
  areaName,
  disabled,
  primary,
  className,
}: {
  item: RankedCandidate;
  areaName: string;
  disabled: boolean;
  primary: boolean;
  className?: string;
}) {
  const { dispatch, basePath } = useWorkspace();
  const router = useRouter();
  const { scenarios, zeroCustomerExposureCents, rankingMonths } =
    item.evaluation;

  function save() {
    const experimentId = newId();
    dispatch({
      type: "savePlan",
      candidateId: item.candidate.id,
      experimentId,
      promoCode: newPromoCode(areaName),
      at: new Date().toISOString(),
    });
    router.push(`${basePath}/experiments/${experimentId}`);
  }

  const name = `${CHANNEL_LABEL[item.candidate.channel]} in ${areaName}`;
  const variant = primary ? "primary" : "secondary";
  if (scenarios.base.netCents > 0)
    return (
      <Button
        variant={variant}
        className={className}
        disabled={disabled}
        onClick={save}
        aria-label={`Plan this test: ${name}`}
      >
        Plan this test
      </Button>
    );
  return (
    <ConfirmButton
      variant={variant}
      className={className}
      disabled={disabled}
      aria-label={`Plan this test anyway: ${name}`}
      title="Plan a test that isn't expected to pay off?"
      message={
        <p>
          In the likely case, {name} ends the first {periodText(rankingMonths)}{" "}
          at{" "}
          {formatCents(scenarios.base.netCents)}. If nobody signs up, you lose{" "}
          {formatCents(zeroCustomerExposureCents)}. Only go ahead if learning
          from the result is worth that to you.
        </p>
      }
      confirmLabel="Plan it anyway"
      onConfirm={save}
    >
      Plan this test anyway
    </ConfirmButton>
  );
}

export function RecommendationView({
  canExplain = false,
}: {
  /** True when an AI is set up to write the plain-words explanation. */
  canExplain?: boolean;
}) {
  const { state, dispatch, basePath } = useWorkspace();
  const { comparison } = state;
  const editButton = (
    <ButtonLink href={`${basePath}/lab`} variant="secondary">
      Edit tests
    </ButtonLink>
  );

  if (!comparison || comparison.result.decision.kind === "incomplete")
    return (
      <>
        <PageHeader title="Recommendation" />
        <EmptyState
          title={
            comparison
              ? "We need a bit more information"
              : "Nothing to recommend yet"
          }
          action={
            <ButtonLink href={`${basePath}/lab`}>Compare tests</ButtonLink>
          }
        >
          Fill in your tests, then compare them.
        </EmptyState>
      </>
    );

  const { result, limits, economics } = comparison;
  const { decision, ranked, excluded } = result;
  const period = periodText(result.config.rankingHorizonMonths);
  const periodNote = `${periodAdjective(result.config.rankingHorizonMonths)} estimate`;
  const areaName = ({ neighborhoodId }: Candidate) =>
    state.neighborhoods.find(({ id }) => id === neighborhoodId)?.name ??
    "Unknown area";
  const titleOf = (candidate: Candidate) =>
    `${CHANNEL_LABEL[candidate.channel]} in ${areaName(candidate)}`;

  const isStale = comparisonIsStale(state);
  const canRecompare =
    state.candidates.length > 0 &&
    state.candidates.every(
      (candidate) => Object.keys(candidateErrors(candidate)).length === 0,
    );
  const active = activeExperiment(state);
  const cannotPlan = isStale || active !== undefined;

  const best = ranked.find(
    ({ candidate }) =>
      decision.kind === "test" && candidate.id === decision.candidateId,
  );
  const evidence = ranked.find(
    ({ candidate }) =>
      decision.kind === "no_test" && candidate.id === decision.evidenceOptionId,
  );
  const slowPayoff = !best
    ? ranked.find(({ evaluation }) => laterProfit(evaluation))
    : undefined;
  const slowPayoffTotal = slowPayoff && laterProfit(slowPayoff.evaluation);

  let hero: ReactNode;
  if (best) {
    const { evaluation, candidate } = best;
    hero = (
      <Card labelledBy="decision" className="border-signal! sm:p-8">
        <p className="flex items-center gap-2 font-medium text-signal">
          <ThumbsUp aria-hidden className="size-5" />
          Recommended next test
        </p>
        <h2 id="decision" className="mt-1 text-title font-semibold">
          {titleOf(candidate)}
        </h2>
        <p className="mt-1 max-w-prose text-muted">
          {ranked.length > 1
            ? `It has the best likely result over ${period} of the ${ranked.length} tests within your limits.`
            : `It's the only test within your limits, and it's expected to make money over ${period}.`}
        </p>
        <dl className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Stat
            label="Marketing spend"
            value={formatCents(candidate.marketingSpendCents)}
          />
          <Stat
            label="Likely net"
            value={formatCents(evaluation.scenarios.base.netCents)}
            note={periodNote}
          />
          <Stat
            label="Low case"
            value={formatCents(evaluation.scenarios.low.netCents)}
            note={periodNote}
          />
          <Stat
            label="If nobody signs up"
            value={formatCents(-evaluation.zeroCustomerExposureCents)}
          />
        </dl>
        <div className="mt-6 flex flex-wrap gap-3">
          <SavePlanButton
            item={best}
            areaName={areaName(candidate)}
            disabled={cannotPlan}
            primary
          />
          {editButton}
        </div>
      </Card>
    );
  } else {
    const reason = decision.kind === "no_test" ? decision.reason : null;
    hero = (
      <Card labelledBy="decision" className="border-gold! sm:p-8">
        <p className="flex items-center gap-2 font-medium text-warning-text">
          <CirclePause aria-hidden className="size-5" />
          Our recommendation
        </p>
        <h2 id="decision" className="mt-1 text-title font-semibold">
          Don&apos;t run any of these yet
        </h2>
        <p className="mt-1 max-w-prose text-muted">
          {reason === "none_eligible" &&
            "None of these tests fits your budget and limits. The reasons are below."}
          {reason === "customers_unprofitable" &&
            `Each new customer costs you more to serve than they pay in the first ${period}, so more customers would mean bigger losses. Check your prices and direct costs first.`}
          {reason === "none_profitable" &&
            `In the likely case, none of them makes its money back within ${period}.`}
        </p>
        {slowPayoff && slowPayoffTotal && (
          <p className="mt-4 max-w-prose">
            <strong>It could pay off later.</strong>{" "}
            {titleOf(slowPayoff.candidate)} is estimated at{" "}
            {formatCents(slowPayoffTotal.netCents.base)} after{" "}
            {plural(slowPayoffTotal.months, "month")}, if customers stay as long
            as you expect. We rank on {period} to stay cautious.
          </p>
        )}
        {evidence && (
          <p className="mt-4 max-w-prose">
            <strong>If you want to learn something anyway,</strong>{" "}
            {titleOf(evidence.candidate)} is the cheapest way, at{" "}
            {formatCents(evidence.evaluation.totalCostCents)} in total. It
            isn&apos;t expected to make money in {period}.
          </p>
        )}
        <div className="mt-6">{editButton}</div>
      </Card>
    );
  }

  return (
    <>
      <PageHeader title="Recommendation">
        Estimates based on what you entered. You make the final call.
      </PageHeader>

      <div className="space-y-6">
        {isStale && (
          <Alert
            tone="warning"
            title="Your tests or settings have changed since this comparison"
          >
            <p>Compare again before you plan a test.</p>
            {canRecompare ? (
              <Button
                variant="secondary"
                className="mt-3"
                onClick={() =>
                  dispatch({ type: "compare", at: new Date().toISOString() })
                }
              >
                Compare again
              </Button>
            ) : (
              <div className="mt-3">{editButton}</div>
            )}
          </Alert>
        )}
        {active && (
          <Alert title="You already have a test under way">
            <p>Finish or cancel it before planning another.</p>
            <ButtonLink
              href={`${basePath}/experiments/${active.id}`}
              variant="secondary"
              className="mt-3"
            >
              Open current test
            </ButtonLink>
          </Alert>
        )}

        {hero}

        {canExplain && ranked.length > 0 && (
          <AiExplain
            key={`explain-${comparison.createdAt}`}
            comparison={comparison}
            neighborhoods={state.neighborhoods}
          />
        )}

        {ranked.length > 0 && (
          <section aria-labelledby="ranked-title" className="space-y-4">
            <SectionTitle id="ranked-title">
              {ranked.length > 1 ? "How the tests compare" : "The likely range"}
            </SectionTitle>
            <Card as="div">
              <p className="mb-3 text-muted">
                Estimated result over the first {period}, after costs.
              </p>
              <RankedBars
                items={ranked}
                titleOf={({ rank, candidate }) =>
                  `${rank}. ${titleOf(candidate)}`
                }
              />
            </Card>
            <Card as="div">
              <SideBySide
                items={ranked}
                best={best}
                evidence={evidence}
                titleOf={({ candidate }) => titleOf(candidate)}
                retentionMonths={retentionOf(economics)}
                action={(item) => (
                  <SavePlanButton
                    item={item}
                    areaName={areaName(item.candidate)}
                    disabled={cannotPlan}
                    primary={false}
                    className="w-full max-sm:px-2 max-sm:text-sm sm:w-auto"
                  />
                )}
              />
            </Card>
          </section>
        )}

        <WhatIfPanel
          key={comparison.createdAt}
          comparison={comparison}
          firstId={(best ?? ranked[0] ?? excluded[0]).candidate.id}
          titleOf={titleOf}
        />

        {ranked.length > 0 && (
          <details className="group rounded-card border border-line bg-surface">
            <summary className="flex min-h-11 cursor-pointer items-center px-4 py-3 font-medium text-signal sm:px-6">
              Every number for each test
            </summary>
            <ol className="space-y-8 border-t border-line p-4 sm:p-6">
              {ranked.map((item) => (
                <li key={item.candidate.id}>
                  <h3 className="text-section font-semibold">
                    {item.rank}. {titleOf(item.candidate)}
                  </h3>
                  <div className="mt-3 grid gap-6 lg:grid-cols-2">
                    <ShortTermDetails evaluation={item.evaluation} />
                    <Projections
                      evaluation={item.evaluation}
                      retentionMonths={retentionOf(economics)}
                    />
                  </div>
                </li>
              ))}
            </ol>
          </details>
        )}

        {excluded.length > 0 && (
          <Card labelledBy="excluded-title">
            <SectionTitle id="excluded-title">Left out</SectionTitle>
            <ul className="mt-2 divide-y divide-line">
              {excluded.map(({ candidate, reasons, evaluation }) => (
                <li key={candidate.id} className="py-3">
                  <p className="font-medium">{titleOf(candidate)}</p>
                  {reasons.map((reason) => (
                    <p key={reason} className="text-muted">
                      {exclusionText(reason, limits, evaluation)}
                    </p>
                  ))}
                </li>
              ))}
            </ul>
          </Card>
        )}

        <Card labelledBy="basis-title">
          <SectionTitle id="basis-title">What this is based on</SectionTitle>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
            <li>
              Your own estimates, prices and costs. No outside research was
              used.
            </li>
            <li>
              The ranking uses the first {period}: the likely result first,
              then the low case, then the lower spend.
            </li>
            <li>
              {result.ruleVersion === "1.0.0"
                ? `The calculation rules (version ${result.ruleVersion}) were saved before a mentor reviewed them.`
                : `The calculation rules (version ${result.ruleVersion}) include a mentor's review from December 2026.`}
            </li>
          </ul>
        </Card>
      </div>
    </>
  );
}
