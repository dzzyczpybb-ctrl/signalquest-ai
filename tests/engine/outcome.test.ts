import { describe, expect, it } from "vitest";
import { observedNet, takingsAtUsualPrices } from "../../lib/engine";
import { mixed, oneTimeOnly, recurringOnly } from "./fixtures";

describe("takings at usual prices", () => {
  it("counts a one-time job once", () => {
    expect(takingsAtUsualPrices(oneTimeOnly, 3)).toEqual({
      revenueCents: 15000,
      directCostsCents: 4500,
    });
    // Over three months it's still one job each.
    expect(takingsAtUsualPrices(oneTimeOnly, 3, 3)).toEqual({
      revenueCents: 15000,
      directCostsCents: 4500,
    });
  });

  it("matches the dashboard example: 3 customers, $40 and $10 costs, $55 net", () => {
    const takings = takingsAtUsualPrices(oneTimeOnly, 3)!;
    expect(
      observedNet({
        ...takings,
        payingCustomers: 3,
        marketingSpendCents: 4000,
        extraCostsCents: 1000,
      }),
    ).toBe(5500);
  });

  it("counts recurring customers by month and billing cycle", () => {
    expect(takingsAtUsualPrices(recurringOnly, 2)).toEqual({
      revenueCents: 6000,
      directCostsCents: 2000,
    });
    const weekly = {
      ...recurringOnly,
      recurring: { ...recurringOnly.recurring!, cycle: "weekly" as const },
    };
    // 52 weeks over 12 months is about 4.33 bills a month.
    expect(takingsAtUsualPrices(weekly, 1)!.revenueCents).toBe(13000);
  });

  it("mixes one-time and recurring by the expected share", () => {
    // Half pay $50 once, half pay $30 for the month.
    expect(takingsAtUsualPrices(mixed, 2)).toEqual({
      revenueCents: 8000,
      directCostsCents: 2500,
    });
  });

  it("uses the real split when the owner gives it", () => {
    // 1 one-time job at $50, and 1 recurring customer at $30.
    expect(takingsAtUsualPrices(mixed, 2, 1, 1)).toEqual({
      revenueCents: 8000,
      directCostsCents: 2500,
    });
    expect(takingsAtUsualPrices(mixed, 2, 1, 0)).toEqual({
      revenueCents: 10000,
      directCostsCents: 3000,
    });
    expect(takingsAtUsualPrices(mixed, 2, 1, 3)).toBeNull();
    // With only one plan, the split doesn't apply.
    expect(takingsAtUsualPrices(oneTimeOnly, 2, 1, 2)!.revenueCents).toBe(10000);
  });

  it("gives nothing when prices are incomplete or the count is unknown", () => {
    expect(
      takingsAtUsualPrices(
        { ...oneTimeOnly, oneTime: { revenueCents: null, directCostCents: 0 } },
        2,
      ),
    ).toBeNull();
    expect(takingsAtUsualPrices(oneTimeOnly, Number.NaN)).toBeNull();
    expect(takingsAtUsualPrices(oneTimeOnly, 0)).toEqual({
      revenueCents: 0,
      directCostsCents: 0,
    });
  });
});
