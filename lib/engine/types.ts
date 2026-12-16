/**
 * Shared types for the calculation engine.
 *
 * Conventions: money is integer cents; `null` always means "unknown" and is
 * never treated as zero.
 */

export type Channel = "referral" | "flyer" | "digital_ad";

export type BillingCycle = "weekly" | "biweekly" | "monthly" | "quarterly";

/** A job sold once. Its contribution is counted once, whatever the horizon. */
export interface OneTimePlan {
  revenueCents: number | null;
  directCostCents: number | null;
}

/** A repeating service. Ongoing costs, including travel, belong in direct cost. */
export interface RecurringPlan {
  revenuePerCycleCents: number | null;
  directCostPerCycleCents: number | null;
  cycle: BillingCycle;
  /** Owner's estimate of months a customer stays. At least 1. */
  expectedRetentionMonths: number | null;
}

export interface BusinessEconomics {
  oneTime: OneTimePlan | null;
  recurring: RecurringPlan | null;
  /** Share of new customers on the recurring plan, 0 to 1. Needed only when both plans exist. */
  recurringShare: number | null;
}

export interface BusinessLimits {
  /** Compared with a test's marketing spend. */
  budgetCents: number | null;
  /** Most new customers the business can take on in the ranking period. */
  capacityNewCustomers: number | null;
  /** Optional. Compared with the worst modeled loss, including zero customers. */
  lossLimitCents: number | null;
  /**
   * Months of contribution the ranking counts: 1 (30 days, the default) or 3,
   * for owners with recurring customers. Missing in data saved before it existed.
   */
  rankingMonths?: 1 | 3;
}

/** New paying customers. Estimates may be fractional. */
export interface CustomerRange {
  low: number;
  base: number;
  high: number;
}

export interface Candidate {
  id: string;
  channel: Channel;
  neighborhoodId: string;
  marketingSpendCents: number | null;
  /** One-off extra service and travel costs for this test. Enter 0 if none. */
  extraCostsCents: number | null;
  customers: { low: number | null; base: number | null; high: number | null };
}

export type Scenario = "low" | "base" | "high";
