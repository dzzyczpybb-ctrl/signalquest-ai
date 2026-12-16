import {
  contributionOverMonths,
  lifetimeContribution,
  type CustomerValue,
} from "./economics";
import type { EngineConfig } from "./config";
import type { CustomerRange, Scenario } from "./types";

/** Absorbs floating-point error so an exact break-even is not rounded up. */
const EPSILON = 1e-9;

const SCENARIOS: readonly Scenario[] = ["low", "base", "high"];

/** Rounds to whole cents and avoids returning -0. */
export function roundCents(cents: number): number {
  return Math.round(cents) + 0;
}

function ceilWhole(value: number): number {
  return Math.ceil(value - EPSILON) + 0;
}

export function netContribution(
  customers: number,
  contributionPerCustomerCents: number,
  totalCostCents: number,
): number {
  return roundCents(customers * contributionPerCustomerCents - totalCostCents);
}

/** Marketing spend per new paying customer. Unavailable with zero customers. */
export function marketingCac(
  marketingSpendCents: number,
  customers: number,
): number | null {
  return customers > 0 ? roundCents(marketingSpendCents / customers) : null;
}

/** Whole customers needed to cover the test. Null if each one loses money. */
export function breakEvenCustomers(
  totalCostCents: number,
  contributionPerCustomerCents: number,
): number | null {
  return contributionPerCustomerCents > 0
    ? ceilWhole(totalCostCents / contributionPerCustomerCents)
    : null;
}

export interface Payback {
  /** Null when the plan is not offered or there are no customers. */
  oneTime: "recovered_at_first_job" | "not_recovered" | null;
  recurring: {
    /** Whole months to recover the cost of winning a customer. Null if never. */
    months: number | null;
    /** Null when retention is unknown. */
    withinExpectedRetention: boolean | null;
  } | null;
}

/** Uses the full test cost per customer, so extra costs are not ignored. */
export function payback(
  value: CustomerValue,
  customers: number,
  totalCostCents: number,
): Payback {
  if (!(customers > 0)) return { oneTime: null, recurring: null };
  const cost = totalCostCents / customers;
  const { oneTimeCents, recurringMonthlyCents, retentionMonths } = value;

  return {
    oneTime:
      oneTimeCents === null
        ? null
        : oneTimeCents + EPSILON >= cost
          ? "recovered_at_first_job"
          : "not_recovered",
    recurring:
      recurringMonthlyCents === null
        ? null
        : recurringMonthlyCents <= 0
          ? { months: null, withinExpectedRetention: false }
          : {
              months: ceilWhole(cost / recurringMonthlyCents),
              withinExpectedRetention:
                retentionMonths === null
                  ? null
                  : recurringMonthlyCents * retentionMonths + EPSILON >= cost,
            },
  };
}

export interface ScenarioResult {
  customers: number;
  /** Over the ranking period. */
  netCents: number;
  cacCents: number | null;
}

/** An estimate, never a guarantee. Null net means retention is needed. */
export interface Projection {
  months: number;
  netCents: Record<Scenario, number | null>;
}

export interface Evaluation {
  contributionPerCustomerCents: number;
  lifetimeContributionCents: number | null;
  totalCostCents: number;
  scenarios: Record<Scenario, ScenarioResult>;
  breakEvenCustomers: number | null;
  /** What is lost if nobody signs up. */
  zeroCustomerExposureCents: number;
  /** Largest loss across zero customers and all three scenarios. Never negative. */
  worstCaseLossCents: number;
  /** Based on the base case. */
  payback: Payback;
  projections: Projection[];
  /** Months of contribution the scenarios count. Missing in forecasts saved before 1.1.0, which used 1. */
  rankingMonths?: number;
}

/** Returns null if the ranking horizon needs a retention estimate. */
export function evaluate(
  value: CustomerValue,
  customers: CustomerRange,
  marketingSpendCents: number,
  extraCostsCents: number,
  config: EngineConfig,
): Evaluation | null {
  const perCustomer = contributionOverMonths(value, config.rankingHorizonMonths);
  if (perCustomer === null) return null;

  const totalCost = marketingSpendCents + extraCostsCents;
  const lifetime = lifetimeContribution(value);

  const scenario = (name: Scenario): ScenarioResult => ({
    customers: customers[name],
    netCents: netContribution(customers[name], perCustomer, totalCost),
    cacCents: marketingCac(marketingSpendCents, customers[name]),
  });
  const scenarios = {
    low: scenario("low"),
    base: scenario("base"),
    high: scenario("high"),
  };

  return {
    contributionPerCustomerCents: roundCents(perCustomer),
    lifetimeContributionCents: lifetime === null ? null : roundCents(lifetime),
    totalCostCents: totalCost,
    scenarios,
    breakEvenCustomers: breakEvenCustomers(totalCost, perCustomer),
    zeroCustomerExposureCents: totalCost,
    // If each customer loses money, more customers means a bigger loss.
    worstCaseLossCents: Math.max(
      totalCost,
      ...SCENARIOS.map((name) => -scenarios[name].netCents),
    ),
    payback: payback(value, customers.base, totalCost),
    projections: config.projectionHorizonsMonths.map((months) => {
      const total = contributionOverMonths(value, months);
      const net = (name: Scenario) =>
        total === null
          ? null
          : netContribution(customers[name], total, totalCost);
      return {
        months,
        netCents: { low: net("low"), base: net("base"), high: net("high") },
      };
    }),
    rankingMonths: config.rankingHorizonMonths,
  };
}
