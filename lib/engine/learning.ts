import {
  DEFAULT_CONFIG,
  RULE_VERSION,
  type AttributionMethod,
  type EngineConfig,
} from "./config";
import type { Channel, CustomerRange } from "./types";

/** One result per experiment, with any shift logs already added together. */
export interface ObservedResult {
  experimentId: string;
  businessId: string;
  channel: Channel;
  experimentStatus: "planned" | "running" | "completed" | "cancelled";
  resultStatus: "draft" | "final";
  payingCustomers: number | null;
  /** In the channel's unit. See EXPOSURE_UNIT. */
  exposure: number | null;
  attribution: AttributionMethod | null;
  ranFullPeriod: boolean | null;
  /** ISO dates, YYYY-MM-DD. */
  startDate: string | null;
  endDate: string | null;
}

export type ResultExclusion =
  | "other_business"
  | "other_channel"
  | "duplicate"
  | "not_completed"
  | "not_final"
  | "customers_unknown"
  | "exposure_unknown"
  | "invalid_data"
  | "unreliable_attribution"
  | "duration_unknown";

export interface LearningInput {
  businessId: string;
  channel: Channel;
  /** The owner's own estimate for the planned exposure. */
  ownerEstimate: CustomerRange;
  plannedExposure: number | null;
  results: readonly ObservedResult[];
}

export interface LearningResult {
  ruleVersion: string;
  status:
    | "updated"
    /** A suggestion exists but rests on too few results to lean on. */
    | "limited_evidence"
    | "no_evidence"
    | "invalid_input"
    /** The planned test is too far outside what has been observed. */
    | "out_of_range";
  /** 10th, 50th and 90th percentiles. A suggestion for the owner to accept or edit. */
  suggestion: CustomerRange | null;
  /** Long-run average, for explanation only. */
  expectedCustomers: number | null;
  /** How much the suggestion still rests on the owner's estimate, 0 to 1. */
  ownerEstimateWeight: number;
  used: string[];
  /** Used results from campaigns shorter than the measurement period. */
  shortRuns: string[];
  excluded: { experimentId: string; reasons: ResultExclusion[] }[];
}

/** A normal distribution's 10th to 90th percentile range, in standard deviations. */
const P10_TO_P90_SDS = 2 * 1.2815515655;

/** Far beyond a neighborhood campaign, and keeps the percentile search short. */
const MAX_EXPECTED_CUSTOMERS = 10_000;

function parseDate(value: string | null): number | null {
  if (value === null || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const time = Date.parse(value);
  // Reject dates such as 2026-02-30, which roll over to another day.
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value)
    ? time
    : null;
}

function hasRecordedDates(result: ObservedResult): boolean {
  const start = parseDate(result.startDate);
  const end = parseDate(result.endDate);
  return start !== null && end !== null && end >= start;
}

function exclusionsFor(
  result: ObservedResult,
  input: LearningInput,
  config: EngineConfig,
): ResultExclusion[] {
  const { payingCustomers, exposure, attribution } = result;
  const reasons: ResultExclusion[] = [];

  if (result.businessId !== input.businessId) reasons.push("other_business");
  if (result.channel !== input.channel) reasons.push("other_channel");
  if (result.experimentStatus !== "completed") reasons.push("not_completed");
  if (result.resultStatus !== "final") reasons.push("not_final");

  if (payingCustomers === null) reasons.push("customers_unknown");
  if (exposure === null) reasons.push("exposure_unknown");
  if (
    (payingCustomers !== null &&
      !(Number.isSafeInteger(payingCustomers) && payingCustomers >= 0)) ||
    (exposure !== null && !(Number.isFinite(exposure) && exposure > 0))
  )
    reasons.push("invalid_data");

  if (
    attribution === null ||
    !config.learning.trustedAttribution.includes(attribution)
  )
    reasons.push("unreliable_attribution");
  if (result.ranFullPeriod !== true && !hasRecordedDates(result))
    reasons.push("duration_unknown");

  return reasons;
}

function isValidEstimate({ low, base, high }: CustomerRange): boolean {
  return low >= 0 && low <= base && base <= high && Number.isFinite(high);
}

/**
 * Smallest customer counts reaching each probability (ascending) when the
 * customer rate is Gamma-distributed and counts are Poisson, which makes the
 * counts negative binomial with mean `mean` and shape `shape`.
 */
export function customerPercentiles(
  shape: number,
  mean: number,
  probabilities: readonly number[],
): number[] {
  const logMiss = Math.log(shape / (shape + mean));
  const logHit = Math.log(mean / (shape + mean));

  let count = 0;
  let logProbability = shape * logMiss;
  let cumulative = Math.exp(logProbability);

  return probabilities.map((probability) => {
    while (cumulative < probability) {
      logProbability += Math.log((count + shape) / (count + 1)) + logHit;
      count += 1;
      cumulative += Math.exp(logProbability);
    }
    return count;
  });
}

/**
 * Updates an owner's customer estimate using comparable past results.
 *
 * The unknown is customers per unit of exposure. The owner's estimate counts as
 * a small amount of imaginary past evidence, and each usable result adds real
 * evidence, so results gain weight as they build up. This only ever returns a
 * suggestion; it never changes the owner's inputs.
 */
export function updateEstimate(
  input: LearningInput,
  config: EngineConfig = DEFAULT_CONFIG,
): LearningResult {
  const { ownerEstimate, plannedExposure } = input;
  const usable: ObservedResult[] = [];
  const excluded: LearningResult["excluded"] = [];
  const seen = new Set<string>();

  for (const result of input.results) {
    const reasons = exclusionsFor(result, input, config);
    if (reasons.length === 0 && seen.has(result.experimentId))
      reasons.push("duplicate");

    if (reasons.length > 0) {
      excluded.push({ experimentId: result.experimentId, reasons });
    } else {
      seen.add(result.experimentId);
      usable.push(result);
    }
  }

  const base: LearningResult = {
    ruleVersion: RULE_VERSION,
    status: "no_evidence",
    suggestion: null,
    expectedCustomers: null,
    ownerEstimateWeight: 1,
    used: usable.map(({ experimentId }) => experimentId),
    shortRuns: usable
      .filter(({ ranFullPeriod }) => ranFullPeriod !== true)
      .map(({ experimentId }) => experimentId),
    excluded,
  };

  if (
    !isValidEstimate(ownerEstimate) ||
    plannedExposure === null ||
    !(Number.isFinite(plannedExposure) && plannedExposure > 0)
  )
    return { ...base, status: "invalid_input" };
  if (usable.length === 0) return base;

  const { maxPriorCampaigns, minPriorCustomers, minQualifyingResults } =
    config.learning;

  // A wide low-to-high range means the owner is unsure, so it counts for less.
  const priorMean = Math.max(ownerEstimate.base, minPriorCustomers);
  const priorSd = (ownerEstimate.high - ownerEstimate.low) / P10_TO_P90_SDS;
  const priorCampaigns = Math.min(
    maxPriorCampaigns,
    priorMean / (priorSd * priorSd),
  );

  const priorExposure = priorCampaigns * plannedExposure;
  let shape = priorCampaigns * priorMean;
  let exposure = priorExposure;
  for (const result of usable) {
    shape += result.payingCustomers!;
    exposure += result.exposure!;
  }

  const expected = (shape / exposure) * plannedExposure;
  const summary = {
    ...base,
    expectedCustomers: expected,
    ownerEstimateWeight: priorExposure / exposure,
  };
  if (expected > MAX_EXPECTED_CUSTOMERS)
    return { ...summary, status: "out_of_range" };

  const [low, median, high] = customerPercentiles(
    shape,
    expected,
    [0.1, 0.5, 0.9],
  );
  return {
    ...summary,
    status:
      usable.length < minQualifyingResults ? "limited_evidence" : "updated",
    suggestion: { low, base: median, high },
  };
}
