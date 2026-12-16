"use client";

import { Lightbulb, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui/button";
import { Alert, Card, EmptyState } from "@/components/ui/display";
import { NumberField, SelectField } from "@/components/ui/fields";
import { PageHeader } from "@/components/workspace/page-header";
import { useWorkspace } from "@/components/workspace/workspace-context";
import {
  DEFAULT_CONFIG,
  resolveEconomics,
  type Channel,
  type CustomerRange,
  type LearningResult,
} from "@/lib/engine";
import { plural } from "@/lib/format";
import { newId } from "@/lib/id";
import { CHANNEL_LABEL } from "@/lib/labels";
import {
  activeExperiment,
  candidateErrors,
  plannedExposure,
  roughRange,
  suggestionFor,
} from "@/lib/workspace/selectors";
import type { LabCandidate, Neighborhood } from "@/lib/workspace/types";
import { LearningNote } from "./learning-note";

const { maxCandidates } = DEFAULT_CONFIG;

function blankCandidate(neighborhoodId: string): LabCandidate {
  return {
    id: newId(),
    channel: "flyer",
    neighborhoodId,
    marketingSpendCents: null,
    extraCostsCents: null,
    customers: { low: null, base: null, high: null },
    plannedExposure: null,
    ownEstimate: null,
  };
}

const rangeText = ({ low, base, high }: CustomerRange) =>
  `${low} low, ${base} likely, ${high} high`;

/** Turns questions an owner can answer into a first customer estimate. */
function EstimateHelper({
  candidate,
  onUse,
}: {
  candidate: LabCandidate;
  onUse: (range: CustomerRange) => void;
}) {
  const [response, setResponse] = useState<number | null>(null);
  const [signUps, setSignUps] = useState<number | null>(null);
  const isAds = candidate.channel === "digital_ad";
  const exposure = plannedExposure(candidate);

  // Ads: cost per enquiry. Others: enquiries per 100 people reached.
  const enquiries =
    exposure === null || response === null || (isAds && response === 0)
      ? null
      : isAds
        ? exposure / (response / 100)
        : (exposure * response) / 100;
  const likely =
    enquiries === null || signUps === null
      ? null
      : (enquiries * Math.min(signUps, 10)) / 10;
  const range = likely === null ? null : roughRange(likely);

  return (
    <details className="rounded-button border border-line">
      <summary className="flex min-h-11 cursor-pointer items-center px-3 font-medium text-signal">
        Help me estimate
      </summary>
      <div className="space-y-4 border-t border-line p-3">
        {exposure === null ? (
          <p className="text-muted">
            {isAds
              ? "Enter the marketing spend first."
              : "Enter how many you plan to reach first."}
          </p>
        ) : (
          <>
            {isAds ? (
              <NumberField
                label="What does one enquiry usually cost?"
                kind="money"
                value={response}
                onChange={setResponse}
              />
            ) : (
              <NumberField
                label="Out of 100 people, how many would contact you?"
                kind="decimal"
                value={response}
                onChange={setResponse}
              />
            )}
            <NumberField
              label="Out of 10 who contact you, how many sign up?"
              kind="decimal"
              value={signUps}
              onChange={setSignUps}
              error={
                signUps !== null && signUps > 10
                  ? "Enter a number from 0 to 10."
                  : undefined
              }
            />
            {range && (
              <div className="space-y-3">
                <p>
                  That gives <strong>{rangeText(range)}</strong>. Low and high
                  are simply half and double, so adjust them if you know better.
                </p>
                <Button variant="secondary" onClick={() => onUse(range)}>
                  Use this estimate
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </details>
  );
}

function Suggestion({
  candidate,
  learning,
  onAccept,
  onUndo,
}: {
  candidate: LabCandidate;
  learning: LearningResult | null;
  onAccept: (range: CustomerRange) => void;
  onUndo: () => void;
}) {
  const suggestion = learning?.suggestion;
  if (!learning || !suggestion) return null;

  const { customers, ownEstimate } = candidate;
  const isInUse =
    ownEstimate !== null &&
    customers.low === suggestion.low &&
    customers.base === suggestion.base &&
    customers.high === suggestion.high;
  const channel = CHANNEL_LABEL[candidate.channel].toLowerCase();
  const basis = `${plural(learning.used.length, "past test")} with ${channel}`;

  return (
    <div className="rounded-button bg-signal-soft p-3">
      <p className="flex gap-2 font-medium">
        <Lightbulb aria-hidden className="mt-0.5 size-5 shrink-0 text-signal" />
        {isInUse ? "Using your past results" : "Your past results suggest"}
      </p>
      {!isInUse && <p className="mt-1">{rangeText(suggestion)}</p>}
      <LearningNote learning={learning} />
      <p className="mt-1 text-sm text-muted">
        From {basis}.{" "}
        {learning.status === "limited_evidence" && "That's limited evidence. "}
        {Math.round(learning.ownerEstimateWeight * 100)}% still rests on your
        own estimate
        {ownEstimate && ` (${rangeText(ownEstimate)})`}.
      </p>
      <Button
        variant="secondary"
        className="mt-3"
        onClick={() => (isInUse ? onUndo() : onAccept(suggestion))}
      >
        {isInUse ? "Go back to my estimate" : "Use this"}
      </Button>
    </div>
  );
}

function CandidateCard({
  index,
  candidate,
  neighborhoods,
  learning,
  showErrors,
  onChange,
  onRemove,
}: {
  index: number;
  candidate: LabCandidate;
  neighborhoods: Neighborhood[];
  learning: LearningResult | null;
  showErrors: boolean;
  onChange: (candidate: LabCandidate) => void;
  onRemove: () => void;
}) {
  const errors = showErrors ? candidateErrors(candidate) : {};
  const { channel, customers } = candidate;
  const set = (change: Partial<LabCandidate>) =>
    onChange({ ...candidate, ...change });
  // Typing a number makes the whole estimate the owner's own again.
  const setCustomers = (change: Partial<LabCandidate["customers"]>) =>
    set({ customers: { ...customers, ...change }, ownEstimate: null });

  return (
    <Card as="li" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-section font-semibold">
          Test {index + 1}
        </h2>
        <Button
          variant="quiet"
          aria-label={`Remove test ${index + 1}`}
          onClick={onRemove}
        >
          <Trash2 aria-hidden className="size-4" />
          Remove
        </Button>
      </div>

      <SelectField
        label="Type of marketing"
        value={channel}
        onChange={(event) =>
          set({
            channel: event.target.value as Channel,
            // Homes reached and offers made aren't the same thing.
            plannedExposure: null,
          })
        }
      >
        {Object.entries(CHANNEL_LABEL).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </SelectField>

      <SelectField
        label="Neighborhood"
        value={candidate.neighborhoodId}
        error={errors.neighborhood}
        onChange={(event) => set({ neighborhoodId: event.target.value })}
      >
        <option value="">Choose an area</option>
        {neighborhoods
          .filter(
            ({ id, excluded }) => !excluded || id === candidate.neighborhoodId,
          )
          .map(({ id, name, excluded }) => (
            <option key={id} value={id}>
              {name}
              {excluded && " (not using)"}
            </option>
          ))}
      </SelectField>

      <NumberField
        label="Marketing spend"
        hint={
          channel === "referral"
            ? "Rewards or discounts you'd give out."
            : channel === "flyer"
              ? "Design, printing and delivery."
              : "What you'd pay for the ads."
        }
        kind="money"
        value={candidate.marketingSpendCents}
        error={errors.marketingSpend}
        onChange={(marketingSpendCents) => set({ marketingSpendCents })}
      />
      <NumberField
        label="One-off extra costs"
        hint="Only costs this test adds once, such as a trial trip. Regular travel belongs in your direct costs. Enter 0 if none."
        kind="money"
        value={candidate.extraCostsCents}
        error={errors.extraCosts}
        onChange={(extraCostsCents) => set({ extraCostsCents })}
      />
      {channel !== "digital_ad" && (
        <NumberField
          label={
            channel === "flyer"
              ? "Homes you plan to reach"
              : "Referral offers you plan to make"
          }
          value={candidate.plannedExposure}
          error={errors.plannedExposure}
          onChange={(exposure) => set({ plannedExposure: exposure })}
        />
      )}

      <fieldset className="space-y-3">
        <legend className="mb-1 font-medium">
          New paying customers in 30 days
        </legend>
        <div className="grid grid-cols-3 gap-2">
          <NumberField
            label="Low"
            value={customers.low}
            onChange={(low) => setCustomers({ low })}
          />
          <NumberField
            label="Likely"
            kind="decimal"
            value={customers.base}
            onChange={(base) => setCustomers({ base })}
          />
          <NumberField
            label="High"
            value={customers.high}
            onChange={(high) => setCustomers({ high })}
          />
        </div>
        {errors.customers && (
          <p className="text-sm text-danger-text">{errors.customers}</p>
        )}
        <EstimateHelper
          key={channel}
          candidate={candidate}
          onUse={(range) => setCustomers(range)}
        />
      </fieldset>

      <Suggestion
        candidate={candidate}
        learning={learning}
        onAccept={(range) =>
          set({
            customers: range,
            ownEstimate: candidate.ownEstimate ?? {
              low: customers.low!,
              base: customers.base!,
              high: customers.high!,
            },
          })
        }
        onUndo={() =>
          set({ customers: candidate.ownEstimate!, ownEstimate: null })
        }
      />
    </Card>
  );
}

export function LabView() {
  const { state, dispatch, basePath } = useWorkspace();
  const router = useRouter();
  const [showErrors, setShowErrors] = useState(false);

  const { candidates, neighborhoods, business } = state;
  const setCandidates = (next: LabCandidate[]) =>
    dispatch({ type: "setCandidates", candidates: next });
  const firstArea = neighborhoods.find(({ excluded }) => !excluded)?.id ?? "";
  const isSetUp =
    resolveEconomics(business.economics).ok &&
    business.limits.budgetCents !== null;
  const hasErrors = candidates.some(
    (candidate) => Object.keys(candidateErrors(candidate)).length > 0,
  );

  function compare() {
    setShowErrors(true);
    if (hasErrors) return;
    setShowErrors(false);
    dispatch({ type: "compare", at: new Date().toISOString() });
    router.push(`${basePath}/recommendation`);
  }

  const addButton = (
    <Button
      variant={candidates.length === 0 ? "primary" : "secondary"}
      onClick={() => setCandidates([...candidates, blankCandidate(firstArea)])}
    >
      <Plus aria-hidden className="size-4" />
      Add a test
    </Button>
  );

  return (
    <>
      <PageHeader title="Compare tests">
        Describe up to {maxCandidates} small tests. We&apos;ll check them
        against your limits and rank them.
      </PageHeader>

      <div className="space-y-6">
        {!isSetUp && (
          <Alert tone="warning" title="Finish your business setup first">
            <p>
              We need your prices, costs and budget before we can compare tests.
            </p>
            <ButtonLink
              href={`${basePath}/settings`}
              variant="secondary"
              className="mt-3"
            >
              Open settings
            </ButtonLink>
          </Alert>
        )}
        {activeExperiment(state) && (
          <Alert title="You already have a test under way">
            You can compare ideas now, but you&apos;ll need to finish or cancel
            the current test before planning another.
          </Alert>
        )}
        {firstArea === "" && (
          <Alert tone="warning" title="Add a neighborhood">
            Every test needs an area.{" "}
            <Link
              href={`${basePath}/neighborhoods`}
              className="text-signal underline underline-offset-4"
            >
              Go to Areas
            </Link>
          </Alert>
        )}

        {candidates.length === 0 ? (
          <EmptyState title="No tests to compare" action={addButton}>
            Add one idea, or a few, to see which is worth trying.
          </EmptyState>
        ) : (
          <>
            <ul className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
              {candidates.map((candidate, index) => (
                <CandidateCard
                  key={candidate.id}
                  index={index}
                  candidate={candidate}
                  neighborhoods={neighborhoods}
                  learning={suggestionFor(state, candidate)}
                  showErrors={showErrors}
                  onChange={(changed) =>
                    setCandidates(
                      candidates.map((item) =>
                        item.id === changed.id ? changed : item,
                      ),
                    )
                  }
                  onRemove={() =>
                    setCandidates(
                      candidates.filter(({ id }) => id !== candidate.id),
                    )
                  }
                />
              ))}
            </ul>

            {showErrors && hasErrors && (
              <Alert tone="error" title="A few things are missing">
                Fill in the fields marked above, or remove that test.
              </Alert>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={compare} disabled={!isSetUp}>
                Compare {plural(candidates.length, "test")}
              </Button>
              {candidates.length < maxCandidates && addButton}
              <p className="text-sm text-muted">
                Your entries are saved as you type.
              </p>
            </div>
          </>
        )}
      </div>
    </>
  );
}
