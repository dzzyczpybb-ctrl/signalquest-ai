import {
  updateEstimate,
  type BusinessEconomics,
  type Channel,
  type LearningResult,
  type ObservedResult,
} from "@/lib/engine";
import { todayIso } from "@/lib/format";
import type { Experiment, LabCandidate, Shift, Workspace } from "./types";

export const MEASUREMENT_DAYS = 30;

const DAY_MS = 86_400_000;

/** The one experiment that is planned or running, if any. */
export function activeExperiment(state: Workspace): Experiment | undefined {
  return state.experiments.find(
    ({ status }) => status === "planned" || status === "running",
  );
}

/** Finished experiments, newest first. */
export function finishedExperiments(state: Workspace): Experiment[] {
  return state.experiments
    .filter(({ status }) => status === "completed" || status === "cancelled")
    .sort((a, b) =>
      (b.endDate ?? b.createdAt).localeCompare(a.endDate ?? a.createdAt),
    );
}

/** Days from start to end, counting both. Null if either is missing. */
export function daysRun(
  startDate: string | null,
  endDate: string | null,
): number | null {
  if (!startDate || !endDate) return null;
  return (Date.parse(endDate) - Date.parse(startDate)) / DAY_MS + 1;
}

/** The date `days` days after an ISO date, as YYYY-MM-DD. */
export function addDays(isoDate: string, days: number): string {
  return new Date(Date.parse(isoDate) + days * DAY_MS).toISOString().slice(0, 10);
}

/** The last day of the measurement period, counting the start as day 1. */
export function lastMeasuredDay(startDate: string): string {
  return addDays(startDate, MEASUREMENT_DAYS - 1);
}

/** Digital ads are measured by dollars spent, the others by people reached. */
function exposureFor(
  channel: Channel,
  spendCents: number | null,
  reached: number | null,
): number | null {
  if (channel !== "digital_ad") return reached;
  return spendCents === null ? null : spendCents / 100;
}

export function plannedExposure(candidate: LabCandidate): number | null {
  return exposureFor(
    candidate.channel,
    candidate.marketingSpendCents,
    candidate.plannedExposure,
  );
}

function toObserved(
  businessId: string,
  experiment: Experiment,
): ObservedResult[] {
  const { result, startDate, endDate, channel } = experiment;
  if (!result) return [];
  const days = daysRun(startDate, endDate);
  return [
    {
      experimentId: experiment.id,
      businessId,
      channel,
      experimentStatus: experiment.status,
      resultStatus: result.status,
      payingCustomers: result.payingCustomers,
      exposure: exposureFor(
        channel,
        result.marketingSpendCents,
        result.exposure,
      ),
      attribution: result.attribution,
      ranFullPeriod: days === null ? null : days >= MEASUREMENT_DAYS,
      endedEarlyConfirmed: result.endedEarlyConfirmed,
      startDate,
      endDate,
      neighborhoodId: experiment.neighborhoodId,
    },
  ];
}

/**
 * Expected stay for recurring customers. Undefined when no customers are
 * recurring, and null when the owner hasn't given an estimate.
 */
export function retentionOf({
  oneTime,
  recurring,
  recurringShare,
}: BusinessEconomics): number | null | undefined {
  if (!recurring || (oneTime && recurringShare === 0)) return undefined;
  return recurring.expectedRetentionMonths;
}

/** What past results on this channel suggest. Null until the estimate is filled in. */
export function suggestionFor(
  state: Workspace,
  candidate: LabCandidate,
): LearningResult | null {
  const { low, base, high } = candidate.ownEstimate ?? candidate.customers;
  if (low === null || base === null || high === null) return null;
  return updateEstimate({
    businessId: state.business.id,
    channel: candidate.channel,
    ownerEstimate: { low, base, high },
    plannedExposure: plannedExposure(candidate),
    plannedNeighborhoodId: candidate.neighborhoodId || null,
    plannedStartDate: todayIso(),
    results: state.experiments
      .filter(({ channel }) => channel === candidate.channel)
      .flatMap((experiment) => toObserved(state.business.id, experiment)),
  });
}

/** Which logged results on a channel can be learned from, and why others cannot. */
export function evidenceFor(state: Workspace, channel: Channel) {
  const { used, shortRuns, excluded } = updateEstimate({
    businessId: state.business.id,
    channel,
    ownerEstimate: { low: 0, base: 0, high: 0 },
    plannedExposure: 1,
    results: state.experiments
      .filter((experiment) => experiment.channel === channel)
      .flatMap((experiment) => toObserved(state.business.id, experiment)),
  });
  return { used, shortRuns, excluded };
}

export type CandidateField =
  | "neighborhood"
  | "marketingSpend"
  | "extraCosts"
  | "plannedExposure"
  | "customers";

/** Problems to fix before a test can be compared, by field. */
export function candidateErrors(
  candidate: LabCandidate,
): Partial<Record<CandidateField, string>> {
  const { low, base, high } = candidate.customers;
  const errors: Partial<Record<CandidateField, string>> = {};

  if (!candidate.neighborhoodId) errors.neighborhood = "Choose a neighborhood.";
  if (candidate.marketingSpendCents === null)
    errors.marketingSpend = "Enter the marketing spend.";
  if (candidate.extraCostsCents === null)
    errors.extraCosts = "Enter extra costs, or 0 if there are none.";
  if (candidate.channel !== "digital_ad" && !candidate.plannedExposure)
    errors.plannedExposure = "Enter how many you plan to reach.";
  if (low === null || base === null || high === null)
    errors.customers = "Enter all three customer estimates.";
  else if (low > base || base > high)
    errors.customers = "Low can't be above likely, or likely above high.";

  return errors;
}

/** Whether the inputs changed after the saved comparison was calculated. */
export function comparisonIsStale(state: Workspace): boolean {
  const { comparison, business, candidates } = state;
  if (!comparison) return false;
  // Comparisons saved before the 3-month choice existed used 30 days.
  const withPeriod = (limits: Workspace["business"]["limits"]) => ({
    ...limits,
    rankingMonths: limits.rankingMonths ?? 1,
  });
  return (
    JSON.stringify([
      comparison.economics,
      withPeriod(comparison.limits),
      comparison.candidates,
    ]) !==
    JSON.stringify([business.economics, withPeriod(business.limits), candidates])
  );
}

type ShiftTotal = "exposure" | "spendCents" | "leads" | "payingCustomers";

/** Adds up shifts. A total is null if any shift left that value unknown. */
export function shiftTotals(
  shifts: readonly Shift[],
): Record<ShiftTotal, number | null> {
  const total = (key: ShiftTotal) =>
    shifts.reduce<number | null>((sum, shift) => {
      const value = shift[key];
      return sum === null || value === null ? null : sum + value;
    }, 0);
  return {
    exposure: total("exposure"),
    spendCents: total("spendCents"),
    leads: total("leads"),
    payingCustomers: total("payingCustomers"),
  };
}

/** Adds up the known values. The total is null when none of them is known. */
export function knownTotal(values: (number | null)[]): {
  total: number | null;
  missing: number;
} {
  const known = values.filter((value) => value !== null);
  return {
    total:
      known.length > 0 ? known.reduce((sum, value) => sum + value, 0) : null,
    missing: values.length - known.length,
  };
}

/**
 * Starting range for an owner who has no past results. Half and double the
 * likely value are a plain rule of thumb, and the screen says so.
 */
export function roughRange(likely: number): {
  low: number;
  base: number;
  high: number;
} {
  const base = Math.round(likely);
  return { low: Math.floor(base / 2), base, high: Math.max(base * 2, 1) };
}
