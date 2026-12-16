import { DEFAULT_CONFIG, RULE_VERSION, type EngineConfig } from "./config";
import { isCents, resolveEconomics, type EconomicsIssue } from "./economics";
import { evaluate, type Evaluation } from "./metrics";
import type {
  BusinessEconomics,
  BusinessLimits,
  Candidate,
  CustomerRange,
} from "./types";

export type SetupIssue =
  | EconomicsIssue
  | "budget_missing"
  | "limit_invalid"
  | "retention_needed_for_ranking"
  | "no_candidates"
  | "too_many_candidates"
  | "duplicate_candidate_id"
  | "no_valid_candidates";

export type ExclusionReason =
  | "spend_missing"
  | "extra_costs_missing"
  | "cost_invalid"
  | "customers_missing"
  | "customers_invalid"
  | "over_budget"
  | "over_capacity"
  | "over_loss_limit";

export type CandidateWarning = "high_case_over_capacity" | "capacity_unknown";

export interface RankedCandidate {
  rank: number;
  candidate: Candidate;
  evaluation: Evaluation;
  warnings: CandidateWarning[];
}

export interface ExcludedCandidate {
  candidate: Candidate;
  reasons: ExclusionReason[];
  /** Null when the inputs were missing or invalid. */
  evaluation: Evaluation | null;
}

export type Decision =
  | { kind: "test"; candidateId: string }
  | {
      kind: "no_test";
      reason: "none_eligible" | "none_profitable" | "customers_unprofitable";
      /** Affordable way to gather evidence. Never present it as profitable. */
      evidenceOptionId: string | null;
    }
  /** Inputs are missing or invalid, so no advice can be given either way. */
  | { kind: "incomplete"; issues: SetupIssue[] };

export interface RankingInput {
  economics: BusinessEconomics;
  limits: BusinessLimits;
  candidates: readonly Candidate[];
}

export interface RankingResult {
  ruleVersion: string;
  config: EngineConfig;
  decision: Decision;
  ranked: RankedCandidate[];
  excluded: ExcludedCandidate[];
}

interface ValidCandidate {
  marketingSpendCents: number;
  extraCostsCents: number;
  customers: CustomerRange;
}

function validateCandidate(
  candidate: Candidate,
):
  | { ok: true; value: ValidCandidate }
  | { ok: false; reasons: ExclusionReason[] } {
  const { marketingSpendCents, extraCostsCents, customers } = candidate;
  const { low, base, high } = customers;
  const reasons: ExclusionReason[] = [];

  if (marketingSpendCents === null) reasons.push("spend_missing");
  if (extraCostsCents === null) reasons.push("extra_costs_missing");
  if (
    [marketingSpendCents, extraCostsCents].some(
      (cents) => cents !== null && !isCents(cents),
    )
  )
    reasons.push("cost_invalid");

  if (low === null || base === null || high === null)
    reasons.push("customers_missing");
  else if (!(low >= 0 && low <= base && base <= high && Number.isFinite(high)))
    reasons.push("customers_invalid");

  if (reasons.length > 0) return { ok: false, reasons };
  return {
    ok: true,
    value: {
      marketingSpendCents: marketingSpendCents!,
      extraCostsCents: extraCostsCents!,
      customers: { low: low!, base: base!, high: high! },
    },
  };
}

function findSetupIssues(
  { limits, candidates }: RankingInput,
  config: EngineConfig,
): SetupIssue[] {
  const issues: SetupIssue[] = [];
  const { budgetCents, capacityNewCustomers, lossLimitCents } = limits;

  if (budgetCents === null) issues.push("budget_missing");
  if (
    [budgetCents, lossLimitCents].some(
      (cents) => cents !== null && !isCents(cents),
    ) ||
    (capacityNewCustomers !== null && !(capacityNewCustomers >= 0))
  )
    issues.push("limit_invalid");

  if (candidates.length === 0) issues.push("no_candidates");
  if (candidates.length > config.maxCandidates)
    issues.push("too_many_candidates");
  if (new Set(candidates.map(({ id }) => id)).size !== candidates.length)
    issues.push("duplicate_candidate_id");

  return issues;
}

function compareIds(a: Candidate, b: Candidate): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Best base case, then better downside, then lower spend, then id. */
function compareRanked(
  a: Omit<RankedCandidate, "rank">,
  b: Omit<RankedCandidate, "rank">,
): number {
  return (
    b.evaluation.scenarios.base.netCents -
      a.evaluation.scenarios.base.netCents ||
    b.evaluation.scenarios.low.netCents - a.evaluation.scenarios.low.netCents ||
    a.candidate.marketingSpendCents! - b.candidate.marketingSpendCents! ||
    compareIds(a.candidate, b.candidate)
  );
}

/** Cheapest eligible test by total cost. */
function findEvidenceOption(ranked: RankedCandidate[]): string | null {
  const [cheapest] = [...ranked].sort(
    (a, b) =>
      a.evaluation.totalCostCents - b.evaluation.totalCostCents ||
      a.rank - b.rank,
  );
  return cheapest?.candidate.id ?? null;
}

/**
 * Filters and ranks candidate experiments. Pure and deterministic: the same
 * input always gives the same result, whatever order the candidates are in.
 */
export function rankCandidates(
  input: RankingInput,
  baseConfig: EngineConfig = DEFAULT_CONFIG,
): RankingResult {
  // The owner's choice in Settings, when made, sets how many months count.
  const { rankingMonths } = input.limits;
  const config =
    rankingMonths === undefined
      ? baseConfig
      : { ...baseConfig, rankingHorizonMonths: rankingMonths };
  const finish = (
    decision: Decision,
    ranked: RankedCandidate[] = [],
    excluded: ExcludedCandidate[] = [],
  ): RankingResult => ({
    ruleVersion: RULE_VERSION,
    config,
    decision,
    ranked,
    excluded,
  });

  const economics = resolveEconomics(input.economics);
  const issues = findSetupIssues(input, config);
  if (!economics.ok)
    return finish({
      kind: "incomplete",
      issues: [...economics.issues, ...issues],
    });
  if (
    config.rankingHorizonMonths > 1 &&
    economics.value.recurringShare > 0 &&
    economics.value.retentionMonths === null
  )
    issues.push("retention_needed_for_ranking");
  if (issues.length > 0) return finish({ kind: "incomplete", issues });

  const { budgetCents, capacityNewCustomers, lossLimitCents } = input.limits;
  const eligible: Omit<RankedCandidate, "rank">[] = [];
  const excluded: ExcludedCandidate[] = [];

  for (const candidate of input.candidates) {
    const valid = validateCandidate(candidate);
    if (!valid.ok) {
      excluded.push({ candidate, reasons: valid.reasons, evaluation: null });
      continue;
    }

    const { marketingSpendCents, extraCostsCents, customers } = valid.value;
    // Not null: a missing retention estimate was already reported above.
    const evaluation = evaluate(
      economics.value,
      customers,
      marketingSpendCents,
      extraCostsCents,
      config,
    )!;

    const reasons: ExclusionReason[] = [];
    if (marketingSpendCents > budgetCents!) reasons.push("over_budget");
    if (capacityNewCustomers !== null && customers.base > capacityNewCustomers)
      reasons.push("over_capacity");
    if (
      lossLimitCents !== null &&
      evaluation.worstCaseLossCents > lossLimitCents
    )
      reasons.push("over_loss_limit");

    if (reasons.length > 0) {
      excluded.push({ candidate, reasons, evaluation });
      continue;
    }

    const warnings: CandidateWarning[] = [];
    if (capacityNewCustomers === null) warnings.push("capacity_unknown");
    else if (customers.high > capacityNewCustomers)
      warnings.push("high_case_over_capacity");
    eligible.push({ candidate, evaluation, warnings });
  }

  excluded.sort((a, b) => compareIds(a.candidate, b.candidate));
  const ranked = eligible
    .sort(compareRanked)
    .map((item, index) => ({ rank: index + 1, ...item }));

  if (ranked.length === 0) {
    const allInvalid = excluded.every(({ evaluation }) => evaluation === null);
    return finish(
      allInvalid
        ? { kind: "incomplete", issues: ["no_valid_candidates"] }
        : { kind: "no_test", reason: "none_eligible", evidenceOptionId: null },
      ranked,
      excluded,
    );
  }

  const [best] = ranked;
  if (best.evaluation.scenarios.base.netCents > 0)
    return finish(
      { kind: "test", candidateId: best.candidate.id },
      ranked,
      excluded,
    );

  // If every customer loses money, gathering evidence would only add losses.
  if (best.evaluation.breakEvenCustomers === null)
    return finish(
      {
        kind: "no_test",
        reason: "customers_unprofitable",
        evidenceOptionId: null,
      },
      ranked,
      excluded,
    );

  return finish(
    {
      kind: "no_test",
      reason: "none_profitable",
      evidenceOptionId: findEvidenceOption(ranked),
    },
    ranked,
    excluded,
  );
}
