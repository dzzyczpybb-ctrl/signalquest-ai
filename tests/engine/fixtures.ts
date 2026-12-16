import type {
  BusinessEconomics,
  BusinessLimits,
  Candidate,
  ObservedResult,
} from "../../lib/engine";

// Made-up numbers for testing only. None of this is real business data.

/** $35 contribution per one-time job, as in the dashboard reference. */
export const oneTimeOnly: BusinessEconomics = {
  oneTime: { revenueCents: 5000, directCostCents: 1500 },
  recurring: null,
  recurringShare: null,
};

/** $20 contribution per month for an expected 5 months. */
export const recurringOnly: BusinessEconomics = {
  oneTime: null,
  recurring: {
    revenuePerCycleCents: 3000,
    directCostPerCycleCents: 1000,
    cycle: "monthly",
    expectedRetentionMonths: 5,
  },
  recurringShare: null,
};

/** Half one-time at $35, half recurring at $20 a month for 5 months. */
export const mixed: BusinessEconomics = {
  oneTime: oneTimeOnly.oneTime,
  recurring: recurringOnly.recurring,
  recurringShare: 0.5,
};

export function withRetention(
  economics: BusinessEconomics,
  expectedRetentionMonths: number | null,
): BusinessEconomics {
  return {
    ...economics,
    recurring: { ...economics.recurring!, expectedRetentionMonths },
  };
}

export const limits: BusinessLimits = {
  budgetCents: 12000,
  capacityNewCustomers: 10,
  lossLimitCents: null,
};

/** The dashboard reference: $40 spend, $10 extra, 1 / 3 / 5 customers. */
export function candidate(overrides: Partial<Candidate> = {}): Candidate {
  return {
    id: "a",
    channel: "referral",
    neighborhoodId: "zone-a",
    marketingSpendCents: 4000,
    extraCostsCents: 1000,
    customers: { low: 1, base: 3, high: 5 },
    ...overrides,
  };
}

export function observed(
  overrides: Partial<ObservedResult> = {},
): ObservedResult {
  return {
    experimentId: "x1",
    businessId: "b1",
    channel: "flyer",
    experimentStatus: "completed",
    resultStatus: "final",
    payingCustomers: 4,
    exposure: 200,
    attribution: "promo_code",
    ranFullPeriod: true,
    endedEarlyConfirmed: null,
    startDate: null,
    endDate: null,
    neighborhoodId: null,
    ...overrides,
  };
}
