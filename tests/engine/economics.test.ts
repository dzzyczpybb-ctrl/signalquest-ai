import { describe, expect, it } from "vitest";
import {
  contributionOverMonths,
  lifetimeContribution,
  resolveEconomics,
  type BillingCycle,
  type BusinessEconomics,
} from "../../lib/engine";
import { mixed, oneTimeOnly, recurringOnly, withRetention } from "./fixtures";

function resolve(economics: BusinessEconomics) {
  const result = resolveEconomics(economics);
  if (!result.ok) throw new Error(result.issues.join());
  return result.value;
}

function issuesOf(economics: BusinessEconomics) {
  const result = resolveEconomics(economics);
  return result.ok ? [] : result.issues;
}

describe("one-time customers", () => {
  it("counts contribution once, whatever the horizon", () => {
    const value = resolve(oneTimeOnly);
    for (const months of [1, 3, 6, 12])
      expect(contributionOverMonths(value, months)).toBe(3500);
    expect(lifetimeContribution(value)).toBe(3500);
  });
});

describe("recurring customers", () => {
  it("adds a month at a time and stops at expected retention", () => {
    const value = resolve(recurringOnly);
    expect(
      [1, 3, 5, 6, 12].map((months) => contributionOverMonths(value, months)),
    ).toEqual([2000, 6000, 10000, 10000, 10000]);
    expect(lifetimeContribution(value)).toBe(10000);
  });

  it("gives only the first month when retention is unknown", () => {
    const value = resolve(withRetention(recurringOnly, null));
    expect(contributionOverMonths(value, 1)).toBe(2000);
    expect(contributionOverMonths(value, 3)).toBeNull();
    expect(lifetimeContribution(value)).toBeNull();
  });

  it.each<[BillingCycle, number]>([
    ["weekly", (2000 * 52) / 12],
    ["biweekly", (2000 * 26) / 12],
    ["monthly", 2000],
    ["quarterly", 2000 / 3],
  ])("converts %s billing to a monthly amount", (cycle, expected) => {
    const value = resolve({
      ...recurringOnly,
      recurring: { ...recurringOnly.recurring!, cycle },
    });
    expect(value.recurringMonthlyCents).toBeCloseTo(expected, 8);
  });
});

describe("a mix of both", () => {
  it("multiplies only the recurring part over time", () => {
    const value = resolve(mixed);
    // Half of $35 once, plus half of $20 a month for up to 5 months.
    expect(
      [1, 3, 6, 12].map((months) => contributionOverMonths(value, months)),
    ).toEqual([2750, 4750, 6750, 6750]);
  });

  it("ignores unknown retention when no customers are recurring", () => {
    const value = resolve({ ...withRetention(mixed, null), recurringShare: 0 });
    expect(contributionOverMonths(value, 12)).toBe(3500);
    expect(lifetimeContribution(value)).toBe(3500);
  });
});

describe("validation", () => {
  it("keeps a negative contribution instead of hiding it", () => {
    const value = resolve({
      ...oneTimeOnly,
      oneTime: { revenueCents: 1000, directCostCents: 1500 },
    });
    expect(value.oneTimeCents).toBe(-500);
  });

  it("requires at least one plan", () => {
    expect(
      issuesOf({ oneTime: null, recurring: null, recurringShare: null }),
    ).toEqual(["no_plan"]);
  });

  it("reports unknown amounts as missing, not zero", () => {
    expect(
      issuesOf({
        oneTime: { revenueCents: null, directCostCents: null },
        recurring: {
          revenuePerCycleCents: null,
          directCostPerCycleCents: null,
          cycle: "monthly",
          expectedRetentionMonths: null,
        },
        recurringShare: null,
      }),
    ).toEqual([
      "one_time_revenue_missing",
      "one_time_cost_missing",
      "recurring_revenue_missing",
      "recurring_cost_missing",
      "recurring_share_missing",
    ]);
  });

  it("accepts a known zero", () => {
    expect(
      issuesOf({
        ...oneTimeOnly,
        oneTime: { revenueCents: 5000, directCostCents: 0 },
      }),
    ).toEqual([]);
  });

  it.each([-1, 10.5, NaN, Infinity])("rejects %s as an amount", (cents) => {
    expect(
      issuesOf({
        ...oneTimeOnly,
        oneTime: { revenueCents: cents, directCostCents: 0 },
      }),
    ).toEqual(["amount_invalid"]);
  });

  it.each([-0.1, 1.1, NaN])("rejects %s as a recurring share", (share) => {
    expect(issuesOf({ ...mixed, recurringShare: share })).toEqual([
      "recurring_share_invalid",
    ]);
  });

  it.each([0, 0.5, -3, NaN, Infinity])("rejects %s months", (months) => {
    expect(issuesOf(withRetention(recurringOnly, months))).toEqual([
      "retention_invalid",
    ]);
  });
});
