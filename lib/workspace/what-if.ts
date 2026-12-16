import {
  contributionOverMonths,
  rankCandidates,
  resolveEconomics,
  type BusinessEconomics,
  type RankingResult,
} from "@/lib/engine";
import type { Comparison, LabCandidate } from "./types";

/** The numbers an owner can try out on one test. */
export interface WhatIf {
  candidateId: string;
  /** Likely number of new customers. Low and high move with it. */
  likely: number;
  marketingSpendCents: number;
  /** What a new customer is worth over the ranking period, after direct costs. */
  worthCents: number;
}

/**
 * What a new customer is worth over the months the ranking uses (30 days
 * unless the owner chose 3 months), in cents.
 */
export function customerWorth(
  economics: BusinessEconomics,
  months = 1,
): number | null {
  const resolved = resolveEconomics(economics);
  const worth = resolved.ok
    ? contributionOverMonths(resolved.value, months)
    : null;
  return worth === null ? null : Math.round(worth);
}

/** The same test with different numbers. The range keeps its width. */
export function changeCandidate(
  candidate: LabCandidate,
  { likely, marketingSpendCents }: WhatIf,
): LabCandidate {
  const { low, base, high } = candidate.customers;
  if (likely === base && marketingSpendCents === candidate.marketingSpendCents)
    return candidate;
  const shift = likely - (base ?? 0);
  // Half customers would otherwise pick up stray decimals.
  const move = (value: number | null) =>
    value === null ? null : Math.max(Math.round((value + shift) * 100) / 100, 0);
  return {
    ...candidate,
    marketingSpendCents,
    customers:
      likely === base
        ? candidate.customers
        : { low: move(low), base: likely, high: move(high) },
    // As with typing a number, the estimate is the owner's own again.
    ownEstimate: likely === base ? candidate.ownEstimate : null,
  };
}

/**
 * Ranks the tests again with the numbers being tried out, using the same rules as
 * the real comparison. Only the ranking-period results mean anything here.
 */
export function tryNumbers(comparison: Comparison, trial: WhatIf): RankingResult {
  const { worthCents, candidateId } = trial;
  const isUsualWorth =
    worthCents ===
    customerWorth(comparison.economics, comparison.limits.rankingMonths);
  return rankCandidates({
    economics: isUsualWorth
      ? comparison.economics
      : {
          // One sale with this contribution is worth the same over any period.
          oneTime: {
            revenueCents: Math.max(worthCents, 0),
            directCostCents: Math.max(-worthCents, 0),
          },
          recurring: null,
          recurringShare: null,
        },
    limits: comparison.limits,
    candidates: comparison.candidates.map((candidate) =>
      candidate.id === candidateId ? changeCandidate(candidate, trial) : candidate,
    ),
  });
}
