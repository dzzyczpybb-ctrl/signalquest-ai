"use client";

import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, SectionTitle, Stat } from "@/components/ui/display";
import { SelectField } from "@/components/ui/fields";
import { Slider } from "@/components/ui/slider";
import { formatCents, formatNumber, plural } from "@/lib/format";
import { exclusionText, periodText } from "@/lib/labels";
import type { Comparison, LabCandidate } from "@/lib/workspace/types";
import {
  customerWorth,
  tryNumbers,
  type WhatIf,
} from "@/lib/workspace/what-if";

/** Room to move on a slider: about double, rounded up to a whole step. */
const roomAbove = (usual: number, least: number, step: number) =>
  usual + Math.ceil(Math.max(Math.abs(usual), least) / step) * step;

/** One sentence on what the numbers being tried would do to the recommendation. */
function verdict(
  { ranked, excluded, decision }: ReturnType<typeof tryNumbers>,
  trial: WhatIf,
  comparison: Comparison,
): string {
  const left = excluded.find(
    ({ candidate }) => candidate.id === trial.candidateId,
  );
  if (left)
    return `We'd leave this test out. ${left.reasons
      .map((reason) =>
        exclusionText(reason, comparison.limits, left.evaluation),
      )
      .join(" ")}`;
  const item = ranked.find(
    ({ candidate }) => candidate.id === trial.candidateId,
  );
  if (!item) return "These numbers can't be compared.";
  if (decision.kind === "test" && decision.candidateId === trial.candidateId)
    return ranked.length > 1
      ? `We'd recommend this test out of the ${ranked.length} within your limits.`
      : "We'd recommend this test. It's the only one within your limits.";
  if (item.evaluation.scenarios.base.netCents <= 0)
    return `It wouldn't make its money back in ${periodText(item.evaluation.rankingMonths)}, so we wouldn't recommend it.`;
  return `It would come in at number ${item.rank} of ${ranked.length}.`;
}

/**
 * Sliders for trying out one test's numbers. They go through the same rules as the
 * real comparison, and nothing here is saved.
 */
export function WhatIfPanel({
  comparison,
  firstId,
  titleOf,
}: {
  comparison: Comparison;
  firstId: string;
  titleOf: (candidate: LabCandidate) => string;
}) {
  const months = comparison.limits.rankingMonths ?? 1;
  const period = periodText(months);
  const worth = customerWorth(comparison.economics, months) ?? 0;
  const startFor = (id: string): WhatIf => {
    const { customers, marketingSpendCents } = comparison.candidates.find(
      (candidate) => candidate.id === id,
    )!;
    return {
      candidateId: id,
      likely: customers.base ?? 0,
      marketingSpendCents: marketingSpendCents ?? 0,
      worthCents: worth,
    };
  };
  const [trial, setTrial] = useState(() => startFor(firstId));
  const start = startFor(trial.candidateId);
  const isChanged =
    trial.likely !== start.likely ||
    trial.marketingSpendCents !== start.marketingSpendCents ||
    trial.worthCents !== start.worthCents;

  const result = tryNumbers(comparison, trial);
  const evaluation = [...result.ranked, ...result.excluded].find(
    ({ candidate }) => candidate.id === trial.candidateId,
  )?.evaluation;
  const net = evaluation?.scenarios.base.netCents ?? null;

  return (
    <Card labelledBy="what-if-title">
      <SectionTitle id="what-if-title">Try different numbers</SectionTitle>
      <p className="mt-1 max-w-prose text-muted">
        See how the answer changes if your estimates are off. Nothing here is
        saved.
      </p>
      <div className="mt-5 grid gap-6 lg:grid-cols-2 lg:gap-10">
        <div className="space-y-5">
          {comparison.candidates.length > 1 && (
            <SelectField
              label="Test to change"
              value={trial.candidateId}
              onChange={(event) => setTrial(startFor(event.target.value))}
            >
              {comparison.candidates.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {titleOf(candidate)}
                </option>
              ))}
            </SelectField>
          )}
          <Slider
            label="New customers, likely"
            hint="The low and high cases move with it."
            value={trial.likely}
            usual={start.likely}
            max={roomAbove(start.likely, 5, 1)}
            step={1}
            format={formatNumber}
            onChange={(likely) => setTrial({ ...trial, likely })}
          />
          <Slider
            label="Marketing cost"
            hint="Spending less usually brings fewer customers, so you may want to move both."
            value={trial.marketingSpendCents}
            usual={start.marketingSpendCents}
            max={roomAbove(start.marketingSpendCents, 5000, 500)}
            step={500}
            format={formatCents}
            onChange={(marketingSpendCents) =>
              setTrial({ ...trial, marketingSpendCents })
            }
          />
          <Slider
            label="Value of a new customer"
            hint={`First ${period}, after direct costs. This changes every test.`}
            value={trial.worthCents}
            usual={start.worthCents}
            max={roomAbove(start.worthCents, 2000, 100)}
            step={100}
            format={formatCents}
            onChange={(worthCents) => setTrial({ ...trial, worthCents })}
          />
        </div>
        <div className="flex flex-col rounded-card bg-canvas p-5 sm:p-6">
          <div aria-live="polite">
            <p className="text-sm text-muted">
              Likely net in {period} (estimate)
            </p>
            <p
              className={`text-hero font-semibold sm:text-5xl ${
                net === null ? "" : net > 0 ? "text-gain" : "text-danger-text"
              }`}
            >
              {formatCents(net)}
            </p>
            <p className="mt-3">{verdict(result, trial, comparison)}</p>
          </div>
          {evaluation && (
            <dl className="mt-5 grid grid-cols-2 gap-4">
              <Stat
                label="Low case"
                value={formatCents(evaluation.scenarios.low.netCents)}
              />
              <Stat
                label="High case"
                value={formatCents(evaluation.scenarios.high.netCents)}
              />
              <Stat
                label="If nobody signs up"
                value={formatCents(-evaluation.zeroCustomerExposureCents)}
              />
              <Stat
                label="Break-even"
                value={
                  evaluation.breakEvenCustomers === null
                    ? "Never"
                    : plural(evaluation.breakEvenCustomers, "customer")
                }
              />
            </dl>
          )}
          <div className="mt-auto pt-5">
            <Button
              variant="secondary"
              disabled={!isChanged}
              onClick={() => setTrial(start)}
            >
              <RotateCcw aria-hidden className="size-4" />
              Back to your numbers
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
