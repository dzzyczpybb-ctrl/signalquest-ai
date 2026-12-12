import { marketingCac, roundCents } from "./metrics";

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
