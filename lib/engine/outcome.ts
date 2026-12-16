import { CYCLES_PER_MONTH, resolveEconomics } from "./economics";
import { marketingCac, roundCents, type Evaluation } from "./metrics";
import type { BusinessEconomics, Scenario } from "./types";

/** What actually happened over the measurement period. Null means unknown. */
export interface ActualTotals {
  marketingSpendCents: number | null;
  extraCostsCents: number | null;
  payingCustomers: number | null;
  revenueCents: number | null;
  directCostsCents: number | null;
}

/** Observed net contribution. Null if any part is unknown, never a guess. */
export function observedNet(actual: ActualTotals): number | null {
  const { revenueCents, directCostsCents, marketingSpendCents } = actual;
  const { extraCostsCents } = actual;
  if (
    revenueCents === null ||
    directCostsCents === null ||
    marketingSpendCents === null ||
    extraCostsCents === null
  )
    return null;
  return roundCents(
    revenueCents - directCostsCents - marketingSpendCents - extraCostsCents,
  );
}

export function observedCac(actual: ActualTotals): number | null {
  const { marketingSpendCents, payingCustomers } = actual;
  return marketingSpendCents === null || payingCustomers === null
    ? null
    : marketingCac(marketingSpendCents, payingCustomers);
}

/**
 * The forecast net over the 30-day measurement period, which is what actual
 * results are compared with. A forecast ranked over 3 months keeps its 30-day
 * numbers among its projections.
 */
export function measuredNet(evaluation: Evaluation): Record<Scenario, number> {
  const { scenarios, projections, rankingMonths = 1 } = evaluation;
  const firstMonth = projections.find(({ months }) => months === 1)?.netCents;
  const pick = (name: Scenario) =>
    rankingMonths === 1
      ? scenarios[name].netCents
      : (firstMonth?.[name] ?? scenarios[name].netCents);
  return { low: pick("low"), base: pick("base"), high: pick("high") };
}

export type ForecastComparison = "below" | "within" | "above";

/** Where an actual value fell against the low-to-high forecast range. */
export function compareWithForecast(
  actual: number | null,
  forecast: readonly number[],
): ForecastComparison | null {
  if (actual === null || forecast.length === 0) return null;
  if (actual < Math.min(...forecast)) return "below";
  if (actual > Math.max(...forecast)) return "above";
  return "within";
}

/**
 * What new customers would pay, and cost to serve, at the owner's usual prices
 * over the measurement period. Used only when the owner confirms that each new
 * customer paid the usual price, and labeled as worked out from prices.
 *
 * One-time jobs count once. Recurring customers count for `months` months.
 * When the business offers both, `recurringCustomers` says how many chose the
 * recurring plan; without it the expected share is used. Null when the prices
 * aren't complete or the counts don't add up.
 */
export function takingsAtUsualPrices(
  economics: BusinessEconomics,
  customers: number,
  months = 1,
  recurringCustomers?: number,
): { revenueCents: number; directCostsCents: number } | null {
  const resolved = resolveEconomics(economics);
  if (!resolved.ok || !(customers >= 0)) return null;
  const { oneTime, recurring } = economics;
  let recurringCount = customers * resolved.value.recurringShare;
  if (oneTime && recurring && recurringCustomers !== undefined) {
    if (!(recurringCustomers >= 0 && recurringCustomers <= customers))
      return null;
    recurringCount = recurringCustomers;
  }
  const oneTimeCount = customers - recurringCount;
  const recurringMonths = recurring
    ? CYCLES_PER_MONTH[recurring.cycle] * months
    : 0;
  const total = (oneTimeCents: number, perCycleCents: number) =>
    roundCents(
      oneTimeCount * oneTimeCents +
        recurringCount * perCycleCents * recurringMonths,
    );
  return {
    revenueCents: total(
      oneTime?.revenueCents ?? 0,
      recurring?.revenuePerCycleCents ?? 0,
    ),
    directCostsCents: total(
      oneTime?.directCostCents ?? 0,
      recurring?.directCostPerCycleCents ?? 0,
    ),
  };
}
