"use client";

import {
  ArrowLeft,
  ArrowRight,
  CircleCheck,
  CirclePause,
  Clock,
  ThumbsUp,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  addTransitionType,
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  ViewTransition,
  type ReactNode,
} from "react";
import { AiIdeas } from "@/components/features/ai-ideas";
import { Button, ButtonLink } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Alert, Badge, Card, SectionTitle } from "@/components/ui/display";
import { NumberField } from "@/components/ui/fields";
import { Progress } from "@/components/ui/progress";
import { PageHeader } from "@/components/workspace/page-header";
import { useWorkspace } from "@/components/workspace/workspace-context";
import { resolveEconomics, type Evaluation } from "@/lib/engine";
import { formatCents, formatNumber, plural } from "@/lib/format";
import { newId, newPromoCode } from "@/lib/id";
import {
  EFFORT_LABEL,
  FREE_TIPS,
  GROUP_LABEL,
  IDEAS,
  SOURCES,
  findIdea,
  type Idea,
  type IdeaGroup,
  type Sourced,
  type SourceId,
} from "@/lib/ideas/catalog";
import {
  bestStarter,
  checkDraft,
  planForMe,
  reguess,
  spendFor,
  suggestArea,
  toCandidate,
  type PlanDraft,
} from "@/lib/ideas/plan";
import { WARNING_TEXT, exclusionText, periodText } from "@/lib/labels";
import {
  activeExperiment,
  candidateErrors,
  suggestionFor,
} from "@/lib/workspace/selectors";
import type { Workspace } from "@/lib/workspace/types";
import { LearningNote } from "./learning-note";

const STEPS = [
  { id: "idea", label: "Idea" },
  { id: "area", label: "Area" },
  { id: "size", label: "Size" },
  { id: "guess", label: "Guess" },
  { id: "check", label: "Check" },
] as const;

type Step = (typeof STEPS)[number]["id"];

const order = (step: Step) => STEPS.findIndex(({ id }) => id === step);
const STEP_MOTION = {
  "step-forward": "step-forward",
  "step-back": "step-back",
  default: "none",
};

interface SetupState {
  step: Step;
  draft: PlanDraft | null;
  /** The owner typed a spend, so changing the size no longer updates it. */
  spendEdited: boolean;
  /** How "Plan it for me" chose this draft, if it did. */
  plannedBy: "best" | "idea" | null;
}

const START: SetupState = {
  step: "idea",
  draft: null,
  spendEdited: false,
  plannedBy: null,
};

// A half-finished setup lives in this tab's storage (and in memory, for when
// private browsing refuses storage). React reads it the way it reads the look:
// the server and the first draw see a fresh start, then the browser takes over,
// so the two pages always match.
const progressListeners = new Set<() => void>();
const progressInMemory = new Map<string, string>();

function subscribeProgress(listener: () => void) {
  progressListeners.add(listener);
  return () => void progressListeners.delete(listener);
}

function readStoredText(key: string): string | null {
  const kept = progressInMemory.get(key);
  if (kept !== undefined) return kept;
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function parseProgress(text: string | null): SetupState {
  try {
    const saved = JSON.parse(text ?? "null");
    const isValid =
      saved &&
      STEPS.some(({ id }) => id === saved.step) &&
      (saved.draft === null || findIdea(saved.draft?.ideaId));
    return isValid ? { ...START, ...saved } : START;
  } catch {
    return START;
  }
}

/** Keeps a half-finished setup while the owner looks at another page. */
function useStoredProgress(key: string) {
  const text = useSyncExternalStore(
    subscribeProgress,
    () => readStoredText(key),
    () => null,
  );
  const progress = useMemo(() => parseProgress(text), [text]);
  const setProgress = useCallback(
    (next: SetupState | ((current: SetupState) => SetupState)) => {
      const value =
        typeof next === "function" ? next(parseProgress(readStoredText(key))) : next;
      const json = JSON.stringify(value);
      progressInMemory.set(key, json);
      try {
        sessionStorage.setItem(key, json);
      } catch {
        // Private browsing can refuse storage. The setup still works.
      }
      progressListeners.forEach((listener) => listener());
    },
    [key],
  );
  return [progress, setProgress] as const;
}

const signed = (cents: number) =>
  cents > 0 ? `+${formatCents(cents)}` : formatCents(cents);

function sourceText({ source, note }: Sourced<unknown>): string {
  if (note) return note;
  return source ? `From ${SOURCES[source].name}.` : "Our assumption.";
}

/** Says plainly which rates are guesses, without repeating the same words. */
function RateSources({ rates }: { rates: Sourced<number>[] }) {
  const sourced = rates.filter(({ source }) => source !== null);
  return (
    <p className="mt-1 text-sm text-muted">
      {sourced.map((rate) => sourceText(rate)).join(" ")}
      {sourced.length > 0 && " "}
      {sourced.length === rates.length
        ? ""
        : sourced.length === 0
          ? "These rates are our own cautious assumptions, because we didn't find reliable figures. Change the numbers below once you know your own."
          : "The other rate is our own assumption. Change the numbers below once you know your own."}
    </p>
  );
}

function StepList({
  current,
  canOpen,
  onOpen,
}: {
  current: Step;
  canOpen: boolean;
  onOpen: (step: Step) => void;
}) {
  const index = STEPS.findIndex(({ id }) => id === current);
  return (
    <nav aria-label="Steps" className="mb-6">
      <p className="mb-2 text-sm text-muted sm:hidden">
        Step {index + 1} of {STEPS.length}: {STEPS[index].label}
      </p>
      <ol className="flex gap-2">
        {STEPS.map(({ id, label }, at) => {
          const isOpenable = canOpen && at < index;
          const content = (
            <>
              <span
                aria-hidden
                className={`block h-1.5 rounded-full ${at <= index ? "bg-signal" : "bg-line"}`}
              />
              <span
                className={`mt-1.5 hidden text-sm sm:block ${at === index ? "font-semibold" : "text-muted"}`}
              >
                {at + 1}. {label}
              </span>
              <span className="sr-only sm:hidden">
                {at + 1}. {label}
              </span>
            </>
          );
          return (
            <li
              key={id}
              className="flex-1"
              aria-current={at === index ? "step" : undefined}
            >
              {isOpenable ? (
                <button
                  type="button"
                  onClick={() => onOpen(id)}
                  className="block w-full rounded-button py-1 text-left hover:text-signal"
                >
                  {content}
                </button>
              ) : (
                <div className="py-1">{content}</div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function StepButtons({
  onBack,
  next,
  onSkip,
}: {
  onBack?: () => void;
  next?: ReactNode;
  onSkip?: () => void;
}) {
  return (
    <div className="mt-6 flex flex-wrap items-center gap-3">
      {onBack && (
        <Button variant="secondary" onClick={onBack}>
          <ArrowLeft aria-hidden className="size-4" />
          Back
        </Button>
      )}
      {next}
      {onSkip && (
        <Button variant="quiet" onClick={onSkip}>
          Skip to my plan
        </Button>
      )}
    </div>
  );
}

function NextButton({ onClick }: { onClick: () => void }) {
  return (
    <Button onClick={onClick}>
      Next
      <ArrowRight aria-hidden className="size-4" />
    </Button>
  );
}

function SourceLinks({ ids }: { ids: SourceId[] }) {
  if (ids.length === 0) return null;
  return (
    <span className="text-sm text-muted">
      {" "}
      Source:{" "}
      {ids.map((id, index) => (
        <span key={id}>
          {index > 0 && "; "}
          <a
            href={SOURCES[id].url}
            target="_blank"
            rel="noreferrer"
            className="text-signal underline underline-offset-4"
          >
            {SOURCES[id].name}
          </a>
        </span>
      ))}
      .
    </span>
  );
}

function IdeaStep({
  state,
  onChoose,
  onPlanForMe,
  basePath,
  canLookUp,
}: {
  state: Workspace;
  onChoose: (idea: Idea) => void;
  onPlanForMe: () => void;
  basePath: string;
  canLookUp: boolean;
}) {
  const groups = Object.keys(GROUP_LABEL) as IdeaGroup[];
  return (
    <div className="space-y-8">
      <Card as="div" className="flex flex-wrap items-center gap-4 sm:p-8">
        <div className="min-w-0 flex-1 basis-64">
          <p className="text-section font-semibold">Not sure where to start?</p>
          <p className="mt-1 max-w-prose text-muted">
            We&apos;ll compare the good first ideas with your prices and budget,
            then fill in a whole plan. You can change anything before you save
            it.
          </p>
        </div>
        <Button onClick={onPlanForMe}>Plan it for me</Button>
      </Card>

      {groups.map((group) => (
        <section key={group} aria-labelledby={`group-${group}`}>
          <SectionTitle id={`group-${group}`}>{GROUP_LABEL[group]}</SectionTitle>
          <ul className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {IDEAS.filter((idea) => idea.group === group).map((idea) => {
              const starter = planForMe(state, idea, "preview");
              const cost =
                (starter.marketingSpendCents ?? 0) +
                (starter.extraCostsCents ?? 0);
              return (
                <li key={idea.id}>
                  <button
                    type="button"
                    onClick={() => onChoose(idea)}
                    className="flex h-full min-h-11 w-full flex-col items-start gap-2 rounded-card border border-line bg-surface p-4 text-left hover:border-signal"
                  >
                    <span className="flex w-full flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">{idea.name}</span>
                      {idea.goodFirst && (
                        <Badge tone="accent" icon={ThumbsUp}>
                          Good first test
                        </Badge>
                      )}
                    </span>
                    <span className="text-muted">{idea.summary}</span>
                    <span className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-1 text-sm">
                      <span>
                        {cost === 0
                          ? "Free to start"
                          : `About ${formatCents(cost)} to start`}
                      </span>
                      <span className="flex items-center gap-1 text-muted">
                        <Clock aria-hidden className="size-4" />
                        {EFFORT_LABEL[idea.effort]}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {canLookUp && (
        <AiIdeas serviceType={state.business.serviceType} onUse={onChoose} />
      )}

      <details className="rounded-card border border-line bg-surface">
        <summary className="flex min-h-11 cursor-pointer items-center px-4 font-medium text-signal">
          Free things worth doing first
        </summary>
        <ul className="space-y-3 border-t border-line p-4">
          {FREE_TIPS.map((tip) => (
            <li key={tip.title}>
              <p className="font-medium">{tip.title}</p>
              <p className="text-muted">
                {tip.text}
                <SourceLinks ids={tip.sources} />
              </p>
            </li>
          ))}
        </ul>
      </details>

      <p className="text-muted">
        Costs are starting points from public guides and our own assumptions,
        not quotes. Want to weigh up to 3 ideas side by side?{" "}
        <Link
          href={`${basePath}/lab`}
          className="text-signal underline underline-offset-4"
        >
          Compare them yourself
        </Link>
      </p>
    </div>
  );
}

function AreaStep({
  state,
  draft,
  basePath,
  onChange,
}: {
  state: Workspace;
  draft: PlanDraft;
  basePath: string;
  onChange: (neighborhoodId: string) => void;
}) {
  const areas = state.neighborhoods.filter(({ excluded }) => !excluded);
  const suggested = suggestArea(state);
  const tested = new Set(
    state.experiments
      .filter(({ status }) => status !== "cancelled")
      .map(({ neighborhoodId }) => neighborhoodId),
  );

  if (areas.length === 0)
    return (
      <Alert tone="warning" title="Add an area first">
        <p>Every test needs an area.</p>
        <ButtonLink
          href={`${basePath}/neighborhoods`}
          variant="secondary"
          className="mt-3"
        >
          Choose areas on the map
        </ButtonLink>
      </Alert>
    );

  return (
    <fieldset>
      <legend className="sr-only">Area</legend>
      <ul className="grid gap-3 md:grid-cols-2">
        {areas.map((area) => {
          const isChosen = draft.neighborhoodId === area.id;
          return (
            <li key={area.id}>
              <label
                className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-card border bg-surface p-4 ${
                  isChosen ? "border-signal ring-1 ring-signal" : "border-line"
                }`}
              >
                <input
                  type="radio"
                  name="area"
                  value={area.id}
                  checked={isChosen}
                  onChange={() => onChange(area.id)}
                  className="mt-1 size-5 accent-signal"
                />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{area.name}</span>
                    {area.id === suggested && (
                      <Badge tone="accent">Suggested</Badge>
                    )}
                  </span>
                  <span className="block text-muted">
                    {area.households === null
                      ? "Homes unknown"
                      : `${formatNumber(area.households)} homes`}{" "}
                    · {tested.has(area.id) ? "Tested before" : "Not tested yet"}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 text-muted">
        We suggest the area with the most homes, starting with areas you
        haven&apos;t tested.{" "}
        <Link
          href={`${basePath}/neighborhoods`}
          className="text-signal underline underline-offset-4"
        >
          Add another area on the map
        </Link>
      </p>
    </fieldset>
  );
}

function SizeStep({
  state,
  draft,
  idea,
  showErrors,
  onReach,
  onSpend,
  onExtra,
}: {
  state: Workspace;
  draft: PlanDraft;
  idea: Idea;
  showErrors: boolean;
  onReach: (reach: number | null) => void;
  onSpend: (cents: number | null) => void;
  onExtra: (cents: number | null) => void;
}) {
  const errors = showErrors ? candidateErrors(toCandidate(draft, idea)) : {};
  const { starter, unit } = idea;
  const budget = state.business.limits.budgetCents;
  const area = state.neighborhoods.find(
    ({ id }) => id === draft.neighborhoodId,
  );
  const spend = draft.marketingSpendCents;

  return (
    <div className="max-w-xl space-y-5">
      {starter.kind === "reach" && unit && (
        <NumberField
          label={`How many ${unit.many}?`}
          hint={
            <>
              {sourceText(starter.reach)}
              {area?.households != null &&
                idea.channel === "flyer" &&
                ` ${area.name} has ${formatNumber(area.households)} homes.`}
            </>
          }
          value={draft.reach}
          error={errors.plannedExposure}
          onChange={onReach}
        />
      )}
      <NumberField
        label="Marketing spend"
        kind="money"
        hint={
          starter.kind === "reach"
            ? sourceText(
                starter.centsEach.value > 0 ? starter.centsEach : starter.fixedCents,
              )
            : sourceText(starter.spendCents)
        }
        value={spend}
        error={errors.marketingSpend}
        onChange={onSpend}
      />
      {budget !== null && spend !== null && (
        <Progress
          label={`Of your ${formatCents(budget)} budget for one test`}
          value={formatCents(spend)}
          share={budget === 0 ? null : spend / budget}
          note={
            spend > budget
              ? "That's over your budget. Make the test smaller, or raise the budget in Settings."
              : undefined
          }
        />
      )}
      <NumberField
        label="One-off extra costs"
        kind="money"
        hint="Anything this test adds once, such as a special trip. Usually $0."
        value={draft.extraCostsCents}
        error={errors.extraCosts}
        onChange={onExtra}
      />
    </div>
  );
}

function GuessStep({
  draft,
  idea,
  showErrors,
  onChange,
  onReset,
}: {
  draft: PlanDraft;
  idea: Idea;
  showErrors: boolean;
  onChange: (customers: PlanDraft["customers"]) => void;
  onReset: () => void;
}) {
  const { state } = useWorkspace();
  const errors = showErrors ? candidateErrors(toCandidate(draft, idea)) : {};
  const { starter, unit } = idea;
  const { customers } = draft;
  const set = (change: Partial<PlanDraft["customers"]>) =>
    onChange({ ...customers, ...change });

  let basis: ReactNode = null;
  if (draft.guessFrom === "past") {
    const learning = draft.ownEstimate
      ? suggestionFor(
          state,
          toCandidate({ ...draft, customers: draft.ownEstimate }, idea),
        )
      : null;
    basis = (
      <>
        <p>
          <strong>From your own past results</strong> with this kind of
          marketing, mixed with our starting guess. The more tests you finish,
          the more it rests on your results.
        </p>
        {learning && <LearningNote learning={learning} />}
      </>
    );
  }
  else if (draft.guessFrom === "starter")
    basis =
      starter.kind === "reach" ? (
        <>
          <p>
            <strong>Our starting guess:</strong>{" "}
            {formatNumber(draft.reach)} {unit?.many}, about{" "}
            {starter.contactsPerHundred.value} in 100 get in touch, and{" "}
            {starter.signUpsOfTen.value} in 10 of them sign up.
          </p>
          <RateSources rates={[starter.contactsPerHundred, starter.signUpsOfTen]} />
        </>
      ) : (
        <>
          <p>
            <strong>Our starting guess:</strong>{" "}
            {formatCents(draft.marketingSpendCents)} at about{" "}
            {formatCents(starter.centsPerEnquiry.value)} per enquiry, and{" "}
            {starter.signUpsOfTen.value} in 10 of them sign up.
          </p>
          <RateSources rates={[starter.centsPerEnquiry, starter.signUpsOfTen]} />
        </>
      );
  else if (draft.guessFrom === "owner")
    basis = <p>These are your own numbers.</p>;

  return (
    <div className="max-w-xl space-y-5">
      {basis && <div className="rounded-button bg-signal-soft p-4">{basis}</div>}
      <fieldset className="space-y-3">
        <legend className="mb-1 font-medium">
          New paying customers in the first 30 days
        </legend>
        <div className="grid gap-3 sm:grid-cols-3">
          <NumberField
            label="If it goes badly"
            value={customers.low}
            onChange={(low) => set({ low })}
          />
          <NumberField
            label="Most likely"
            kind="decimal"
            value={customers.base}
            onChange={(base) => set({ base })}
          />
          <NumberField
            label="If it goes well"
            value={customers.high}
            onChange={(high) => set({ high })}
          />
        </div>
        {errors.customers && (
          <p className="text-sm text-danger-text">{errors.customers}</p>
        )}
      </fieldset>
      <p className="text-muted">
        Nobody knows this for sure. A cautious guess is fine: the point of the
        test is to find out.
      </p>
      {draft.guessFrom === "owner" && (
        <Button variant="secondary" onClick={onReset}>
          Use the starting guess again
        </Button>
      )}
    </div>
  );
}

function Outcome({
  label,
  customers,
  cents,
}: {
  label: string;
  customers: number | null;
  cents: number;
}) {
  const Icon = cents > 0 ? TrendingUp : TrendingDown;
  return (
    <div className="rounded-button border border-line p-4">
      <dt className="text-sm text-muted">
        {label}
        {customers !== null && `, ${plural(customers, "customer")}`}
      </dt>
      <dd className="mt-1 flex items-center gap-2 text-section font-semibold">
        <Icon
          aria-hidden
          className={`size-5 shrink-0 ${cents > 0 ? "text-signal" : "text-danger-text"}`}
        />
        {signed(cents)}
        <span className="text-sm font-normal text-muted">
          {cents > 0 ? "gain" : cents < 0 ? "loss" : "even"}
        </span>
      </dd>
    </div>
  );
}

function Verdict({ evaluation }: { evaluation: Evaluation }) {
  const { scenarios, zeroCustomerExposureCents, breakEvenCustomers } =
    evaluation;
  const pays = scenarios.base.netCents > 0;
  const period = periodText(evaluation.rankingMonths);
  return (
    <Card labelledBy="verdict-title" className={pays ? "border-signal!" : "border-gold!"}>
      <p
        className={`flex items-center gap-2 font-medium ${pays ? "text-signal" : "text-warning-text"}`}
      >
        {pays ? (
          <ThumbsUp aria-hidden className="size-5" />
        ) : (
          <CirclePause aria-hidden className="size-5" />
        )}
        {pays ? "Likely to pay off" : `Not expected to pay off in ${period}`}
      </p>
      <h2 id="verdict-title" className="mt-1 text-title font-semibold">
        Most likely {signed(scenarios.base.netCents)} after costs
      </h2>
      <p className="mt-1 max-w-prose text-muted">
        {breakEvenCustomers === null
          ? `Each new customer costs more to serve than they pay in the first ${period}, so check your prices in Settings.`
          : `You need ${plural(Math.ceil(breakEvenCustomers), "new customer")} to cover the cost. Estimates for the first ${period}.`}
      </p>
      <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Outcome
          label="Nobody signs up"
          customers={null}
          cents={-zeroCustomerExposureCents}
        />
        <Outcome
          label="Goes badly"
          customers={scenarios.low.customers}
          cents={scenarios.low.netCents}
        />
        <Outcome
          label="Most likely"
          customers={scenarios.base.customers}
          cents={scenarios.base.netCents}
        />
        <Outcome
          label="Goes well"
          customers={scenarios.high.customers}
          cents={scenarios.high.netCents}
        />
      </dl>
    </Card>
  );
}

function CheckStep({
  state,
  draft,
  idea,
  plannedBy,
  basePath,
  onEdit,
  onSave,
  onRestart,
}: {
  state: Workspace;
  draft: PlanDraft;
  idea: Idea;
  plannedBy: SetupState["plannedBy"];
  basePath: string;
  onEdit: (step: Step) => void;
  onSave: () => void;
  onRestart: () => void;
}) {
  const result = checkDraft(state, draft, idea);
  const [ranked] = result.ranked;
  const [left] = result.excluded;
  const active = activeExperiment(state);
  const area = state.neighborhoods.find(
    ({ id }) => id === draft.neighborhoodId,
  );
  const isSetUp =
    resolveEconomics(state.business.economics).ok &&
    state.business.limits.budgetCents !== null;
  const { low, base, high } = draft.customers;
  const title = `${idea.short} in ${area?.name ?? "an unknown area"}`;
  const { starter } = idea;

  const rows: { step: Step; label: string; value: ReactNode }[] = [
    { step: "idea", label: "Idea", value: idea.name },
    { step: "area", label: "Where", value: area?.name ?? "Not chosen" },
    {
      step: "size",
      label: "Cost",
      value: (
        <>
          {formatCents(draft.marketingSpendCents)} marketing
          {draft.extraCostsCents ? `, ${formatCents(draft.extraCostsCents)} extra` : ""}
          {starter.kind === "reach" &&
            idea.unit &&
            draft.reach !== null &&
            `, ${formatNumber(draft.reach)} ${draft.reach === 1 ? idea.unit.one : idea.unit.many}`}
        </>
      ),
    },
    {
      step: "guess",
      label: "New customers",
      value:
        low === null || base === null || high === null
          ? "Not filled in"
          : `${formatNumber(low)} to ${formatNumber(high)}, most likely ${formatNumber(base)}`,
    },
  ];

  let save: ReactNode = null;
  if (ranked && area && !active) {
    const pays = ranked.evaluation.scenarios.base.netCents > 0;
    save = pays ? (
      <Button onClick={onSave}>
        <CircleCheck aria-hidden className="size-4" />
        Save this plan
      </Button>
    ) : (
      <ConfirmButton
        title="Save a test that isn't expected to pay off?"
        message={
          <p>
            Most likely, {title} ends the first{" "}
            {periodText(ranked.evaluation.rankingMonths)} at{" "}
            {formatCents(ranked.evaluation.scenarios.base.netCents)}. If nobody
            signs up, you lose{" "}
            {formatCents(ranked.evaluation.zeroCustomerExposureCents)}. Only go
            ahead if learning from it is worth that to you.
          </p>
        }
        confirmLabel="Save it anyway"
        onConfirm={onSave}
      >
        Save this plan anyway
      </ConfirmButton>
    );
  }

  return (
    <div className="space-y-6">
      {plannedBy && (
        <Alert title="We filled this in for you">
          {plannedBy === "best"
            ? result.decision.kind === "test"
              ? "We compared the good first ideas with your prices and budget, and this one had the best likely result. "
              : "We compared the good first ideas with your prices and budget. This one is the cheapest way to learn. "
            : ""}
          Check each line and change anything that doesn&apos;t fit.
        </Alert>
      )}

      <Card labelledBy="plan-title">
        <SectionTitle id="plan-title">{title}</SectionTitle>
        <dl className="mt-3 divide-y divide-line">
          {rows.map(({ step, label, value }) => (
            <div
              key={step}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2"
            >
              <dt className="w-32 shrink-0 text-muted">{label}</dt>
              <dd className="min-w-0 flex-1 font-medium">{value}</dd>
              <dd>
                <Button
                  variant="quiet"
                  onClick={() => onEdit(step)}
                  aria-label={`Change ${label.toLowerCase()}`}
                >
                  Change
                </Button>
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      {!isSetUp && (
        <Alert tone="warning" title="Finish your business setup first">
          <p>We need your prices, costs and budget to check this plan.</p>
          <ButtonLink
            href={`${basePath}/settings`}
            variant="secondary"
            className="mt-3"
          >
            Open settings
          </ButtonLink>
        </Alert>
      )}
      {!area && (
        <Alert tone="warning" title="Choose an area for this test">
          <Button
            variant="secondary"
            className="mt-1"
            onClick={() => onEdit("area")}
          >
            Choose an area
          </Button>
        </Alert>
      )}
      {isSetUp && !ranked && left && (
        <Alert tone="warning" title="This plan doesn't fit your limits yet">
          <ul className="list-disc space-y-1 pl-5">
            {left.reasons.map((reason) => (
              <li key={reason}>
                {exclusionText(reason, state.business.limits, left.evaluation)}
              </li>
            ))}
          </ul>
          <Button
            variant="secondary"
            className="mt-3"
            onClick={() =>
              onEdit(
                left.reasons.includes("over_capacity") ||
                  left.reasons.includes("customers_missing") ||
                  left.reasons.includes("customers_invalid")
                  ? "guess"
                  : "size",
              )
            }
          >
            Change the plan
          </Button>
        </Alert>
      )}
      {ranked && (
        <>
          <Verdict evaluation={ranked.evaluation} />
          {ranked.warnings.map((warning) => (
            <p key={warning} className="text-warning-text">
              {WARNING_TEXT[warning]}
            </p>
          ))}
        </>
      )}
      {active && (
        <Alert title="You already have a test under way">
          <p>Finish or cancel it before saving another.</p>
          <ButtonLink
            href={`${basePath}/experiments/${active.id}`}
            variant="secondary"
            className="mt-3"
          >
            Open current test
          </ButtonLink>
        </Alert>
      )}

      <details className="rounded-card border border-line bg-surface">
        <summary className="flex min-h-11 cursor-pointer items-center px-4 font-medium text-signal">
          Where these numbers come from
        </summary>
        <div className="space-y-2 border-t border-line p-4 text-muted">
          <p>
            Gains and losses are worked out from your prices and costs in
            Settings and the plan above. They&apos;re estimates, not a promise.
          </p>
          <p>
            The idea and its starting numbers come from public guides and our
            own assumptions. Guides are often written by companies that sell
            marketing, so treat their figures as rough.
            <SourceLinks ids={idea.sources} />
          </p>
        </div>
      </details>

      <StepButtons
        onBack={() => onEdit("guess")}
        next={
          <>
            {save}
            <Button variant="quiet" onClick={onRestart}>
              Start over
            </Button>
          </>
        }
      />
    </div>
  );
}

const HEADINGS: Record<Step, string> = {
  idea: "What do you want to try?",
  area: "Where do you want to try it?",
  size: "How big should the test be?",
  guess: "How many new customers might you get?",
  check: "Here's your plan",
};

/**
 * Sets up one test a step at a time: idea, area, size, customer guess, then
 * the engine's check. "Plan it for me" fills in every step to start from.
 */
export function StartView({
  canLookUp = false,
}: {
  /** True when the AI can search the web for more ideas. */
  canLookUp?: boolean;
}) {
  const { state, dispatch, basePath } = useWorkspace();
  const router = useRouter();
  const [progress, setProgress] = useStoredProgress(`sq-start:${basePath}`);
  const [showErrors, setShowErrors] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isFirstRender = useRef(true);

  const { step, draft, spendEdited, plannedBy } = progress;
  const idea = findIdea(draft?.ideaId);

  // Moves focus to the new question, so keyboard and screen-reader users
  // start at the top of each step.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  /** Changes step with a slide in the direction you're moving. */
  const move = (to: Step, update: () => void) =>
    startTransition(() => {
      addTransitionType(order(to) < order(step) ? "step-back" : "step-forward");
      update();
    });
  const go = (next: Step) =>
    move(next, () => {
      setShowErrors(false);
      setProgress((current) => ({ ...current, step: next }));
    });
  const setDraft = (next: PlanDraft, change: Partial<SetupState> = {}) =>
    setProgress((current) => ({ ...current, draft: next, ...change }));

  function choose(chosen: Idea) {
    setMessage(null);
    move("area", () =>
      setProgress({
        step: "area",
        draft: planForMe(state, chosen, newId()),
        spendEdited: false,
        plannedBy: null,
      }),
    );
  }

  function planEverything() {
    const best = bestStarter(
      state,
      IDEAS.filter(({ goodFirst }) => goodFirst),
      newId,
    );
    if (!best) {
      setMessage(
        "We couldn't plan a test yet. Check that you've added an area and filled in your prices and budget in Settings.",
      );
      return;
    }
    setMessage(null);
    move("check", () =>
      setProgress({
        step: "check",
        draft: best.draft,
        spendEdited: false,
        plannedBy: "best",
      }),
    );
  }

  /** Moves on only when this step's answers can be used. */
  function next(after: Step, fields: string[]) {
    if (!draft || !idea) return;
    const errors = candidateErrors(toCandidate(draft, idea));
    if (fields.some((field) => field in errors)) {
      setShowErrors(true);
      return;
    }
    go(after);
  }

  function save() {
    if (!draft || !idea) return;
    const area = state.neighborhoods.find(
      ({ id }) => id === draft.neighborhoodId,
    );
    const experimentId = newId();
    dispatch({
      type: "planTest",
      candidate: toCandidate(draft, idea),
      ideaId: idea.id,
      experimentId,
      promoCode: newPromoCode(area?.name ?? ""),
      at: new Date().toISOString(),
    });
    setProgress(START);
    router.push(`${basePath}/experiments/${experimentId}`);
  }

  const heading = (
    <h2
      ref={headingRef}
      tabIndex={-1}
      className="mb-5 text-section font-semibold outline-none"
    >
      {HEADINGS[step]}
      {idea && step !== "idea" && step !== "check" && (
        <span className="block text-body font-normal text-muted">
          {idea.name}
        </span>
      )}
    </h2>
  );

  let body: ReactNode;
  if (step === "idea" || !draft || !idea) {
    body = (
      <>
        {message && (
          <Alert tone="warning" className="mb-6">
            {message}
          </Alert>
        )}
        <IdeaStep
          state={state}
          onChoose={choose}
          onPlanForMe={planEverything}
          basePath={basePath}
          canLookUp={canLookUp}
        />
      </>
    );
  } else if (step === "area") {
    body = (
      <>
        <AreaStep
          state={state}
          draft={draft}
          basePath={basePath}
          onChange={(neighborhoodId) => {
            const moved = { ...draft, neighborhoodId };
            // An idea that reaches every home follows the area's size.
            if (idea.starter.kind === "reach" && idea.starter.reach.value === null) {
              const homes =
                state.neighborhoods.find(({ id }) => id === neighborhoodId)
                  ?.households ?? null;
              moved.reach = homes;
              if (!spendEdited && homes !== null)
                moved.marketingSpendCents = spendFor(idea, homes);
            }
            setDraft(reguess(state, moved, idea));
          }}
        />
        <StepButtons
          onBack={() => go("idea")}
          next={<NextButton onClick={() => next("size", ["neighborhood"])} />}
          onSkip={() => next("check", ["neighborhood"])}
        />
        {showErrors && !draft.neighborhoodId && (
          <p className="mt-3 text-danger-text">Choose an area.</p>
        )}
      </>
    );
  } else if (step === "size") {
    body = (
      <>
        <SizeStep
          state={state}
          draft={draft}
          idea={idea}
          showErrors={showErrors}
          onReach={(reach) => {
            const changed = { ...draft, reach };
            if (!spendEdited && reach !== null)
              changed.marketingSpendCents = spendFor(idea, reach);
            setDraft(reguess(state, changed, idea));
          }}
          onSpend={(marketingSpendCents) =>
            setDraft(reguess(state, { ...draft, marketingSpendCents }, idea), {
              spendEdited: true,
            })
          }
          onExtra={(extraCostsCents) => setDraft({ ...draft, extraCostsCents })}
        />
        <StepButtons
          onBack={() => go("area")}
          next={
            <NextButton
              onClick={() =>
                next("guess", ["plannedExposure", "marketingSpend", "extraCosts"])
              }
            />
          }
          onSkip={() =>
            next("check", ["plannedExposure", "marketingSpend", "extraCosts"])
          }
        />
      </>
    );
  } else if (step === "guess") {
    body = (
      <>
        <GuessStep
          draft={draft}
          idea={idea}
          showErrors={showErrors}
          onChange={(customers) =>
            setDraft({
              ...draft,
              customers,
              guessFrom: "owner",
              ownEstimate: null,
            })
          }
          onReset={() =>
            setDraft(reguess(state, { ...draft, guessFrom: null }, idea))
          }
        />
        <StepButtons
          onBack={() => go("size")}
          next={
            <Button onClick={() => next("check", ["customers"])}>
              Check my plan
              <ArrowRight aria-hidden className="size-4" />
            </Button>
          }
        />
      </>
    );
  } else {
    body = (
      <>
        <CheckStep
          state={state}
          draft={draft}
          idea={idea}
          plannedBy={plannedBy}
          basePath={basePath}
          onEdit={go}
          onSave={save}
          onRestart={() => setProgress(START)}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Start a test">
        One question at a time. We fill in a starting point, and you make the
        final call.
      </PageHeader>
      <StepList
        current={step === "idea" || !draft ? "idea" : step}
        canOpen={draft !== null}
        onOpen={go}
      />
      <ViewTransition
        key={step}
        enter={STEP_MOTION}
        exit={STEP_MOTION}
        default="none"
      >
        <div>
          {heading}
          {body}
        </div>
      </ViewTransition>
    </>
  );
}
