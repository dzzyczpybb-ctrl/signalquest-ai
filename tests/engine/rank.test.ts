import { describe, expect, it } from "vitest";
import { exclusionText } from "../../lib/labels";
import {
  DEFAULT_CONFIG,
  RULE_VERSION,
  breakEvenCustomers,
  rankCandidates,
  type BusinessEconomics,
  type BusinessLimits,
  type Candidate,
  type EngineConfig,
} from "../../lib/engine";
import {
  candidate,
  limits,
  mixed,
  oneTimeOnly,
  recurringOnly,
  withRetention,
} from "./fixtures";

function rank(
  candidates: Candidate[],
  {
    economics = oneTimeOnly,
    config,
    ...limitOverrides
  }: Partial<BusinessLimits> & {
    economics?: BusinessEconomics;
    config?: EngineConfig;
  } = {},
) {
  return rankCandidates(
    { economics, limits: { ...limits, ...limitOverrides }, candidates },
    config,
  );
}

function evaluationOf(
  economics: BusinessEconomics,
  overrides: Partial<Candidate> = {},
) {
  return rank([candidate(overrides)], { economics }).ranked[0].evaluation;
}

describe("the dashboard reference example", () => {
  const result = rank([candidate()]);
  const { evaluation } = result.ranked[0];

  it("earns $55 at three customers and loses $15 at one", () => {
    expect(evaluation.contributionPerCustomerCents).toBe(3500);
    expect(evaluation.scenarios.base.netCents).toBe(5500);
    expect(evaluation.scenarios.low.netCents).toBe(-1500);
  });

  it("reports acquisition cost, break-even and downside", () => {
    expect(evaluation.scenarios.base.cacCents).toBe(1333);
    expect(evaluation.breakEvenCustomers).toBe(2);
    expect(evaluation.zeroCustomerExposureCents).toBe(5000);
    expect(evaluation.worstCaseLossCents).toBe(5000);
  });

  it("is recommended and records the rule version", () => {
    expect(result.decision).toEqual({ kind: "test", candidateId: "a" });
    expect(result.ruleVersion).toBe(RULE_VERSION);
    expect(result.config).toEqual(DEFAULT_CONFIG);
  });
});

describe("zero customers", () => {
  it("has no acquisition cost or payback, and loses the full cost", () => {
    const evaluation = evaluationOf(mixed, {
      customers: { low: 0, base: 0, high: 0 },
    });
    expect(evaluation.scenarios.base).toEqual({
      customers: 0,
      netCents: -5000,
      cacCents: null,
    });
    expect(evaluation.payback).toEqual({ oneTime: null, recurring: null });
  });
});

describe("projections", () => {
  const baseNets = (economics: BusinessEconomics) =>
    evaluationOf(economics).projections.map(({ months, netCents }) => [
      months,
      netCents.base,
    ]);

  it("are identical at 1, 3, 6 and 12 months for one-time customers", () => {
    expect(baseNets(oneTimeOnly)).toEqual([
      [1, 5500],
      [3, 5500],
      [6, 5500],
      [12, 5500],
    ]);
  });

  it("grow for recurring customers until expected retention", () => {
    // 3 customers x $20 x months (5 at most) - $50.
    expect(baseNets(recurringOnly)).toEqual([
      [1, 1000],
      [3, 13000],
      [6, 25000],
      [12, 25000],
    ]);
  });

  it("stay unknown past month one without a retention estimate", () => {
    const evaluation = evaluationOf(withRetention(recurringOnly, null));
    expect(evaluation.projections[0].netCents.base).toBe(1000);
    for (const { netCents } of evaluation.projections.slice(1))
      expect(netCents).toEqual({ low: null, base: null, high: null });
    expect(evaluation.lifetimeContributionCents).toBeNull();
  });

  it.each([oneTimeOnly, recurringOnly, mixed])(
    "match the 30-day ranking value at one month",
    (economics) => {
      const { projections, scenarios } = evaluationOf(economics);
      expect(projections[0].netCents).toEqual({
        low: scenarios.low.netCents,
        base: scenarios.base.netCents,
        high: scenarios.high.netCents,
      });
    },
  );
});

describe("payback", () => {
  it("is immediate when one job covers the cost of winning a customer", () => {
    expect(evaluationOf(oneTimeOnly).payback).toEqual({
      oneTime: "recovered_at_first_job",
      recurring: null,
    });
  });

  it("is never reached when one job does not cover it", () => {
    expect(
      evaluationOf(oneTimeOnly, { customers: { low: 1, base: 1, high: 1 } })
        .payback.oneTime,
    ).toBe("not_recovered");
  });

  it("counts whole months, including extra costs", () => {
    // $120 total / 2 customers = $60 each, at $20 a month.
    const months = (marketingSpendCents: number) =>
      evaluationOf(recurringOnly, {
        marketingSpendCents,
        extraCostsCents: 1000,
        customers: { low: 2, base: 2, high: 2 },
      }).payback.recurring;
    expect(months(11000)).toEqual({ months: 3, withinExpectedRetention: true });
    expect(months(11001)).toEqual({ months: 4, withinExpectedRetention: true });
  });

  it("says when customers are expected to leave first", () => {
    const payback = (retention: number | null) =>
      evaluationOf(withRetention(recurringOnly, retention), {
        customers: { low: 1, base: 1, high: 1 },
      }).payback.recurring;
    expect(payback(2)).toEqual({ months: 3, withinExpectedRetention: false });
    expect(payback(null)).toEqual({ months: 3, withinExpectedRetention: null });
  });

  it("is never reached if the service loses money each month", () => {
    const evaluation = evaluationOf({
      ...recurringOnly,
      recurring: {
        ...recurringOnly.recurring!,
        directCostPerCycleCents: 4000,
      },
    });
    expect(evaluation.payback.recurring).toEqual({
      months: null,
      withinExpectedRetention: false,
    });
  });
});

describe("break-even", () => {
  it("rounds up, but not when the answer is already whole", () => {
    expect(breakEvenCustomers(7000, 3500)).toBe(2);
    expect(breakEvenCustomers(7001, 3500)).toBe(3);
    expect(breakEvenCustomers(0, 3500)).toBe(0);
  });

  it("is not thrown off by converting weekly or quarterly billing", () => {
    for (const perCycle of [1700, 2300, 4900])
      for (const factor of [52 / 12, 26 / 12, 1 / 3])
        for (const customers of [1, 3, 7, 11])
          expect(
            breakEvenCustomers(
              customers * perCycle * factor,
              perCycle * factor,
            ),
          ).toBe(customers);
  });
});

describe("exclusions", () => {
  const reasonsFor = (
    overrides: Partial<Candidate>,
    limitOverrides: Partial<BusinessLimits> = {},
  ) => rank([candidate(overrides)], limitOverrides).excluded[0]?.reasons;

  it("rejects a test over budget but allows one exactly on it", () => {
    expect(reasonsFor({ marketingSpendCents: 12001 })).toEqual(["over_budget"]);
    expect(reasonsFor({ marketingSpendCents: 12000 })).toBeUndefined();
  });

  it("rejects a base case over capacity but allows one at capacity", () => {
    expect(reasonsFor({}, { capacityNewCustomers: 2 })).toEqual([
      "over_capacity",
    ]);
    expect(reasonsFor({}, { capacityNewCustomers: 3 })).toBeUndefined();
  });

  it("flags a high case over capacity without rejecting it", () => {
    const result = rank([candidate()], { capacityNewCustomers: 4 });
    expect(result.ranked[0].warnings).toEqual(["high_case_over_capacity"]);
    expect(result.decision.kind).toBe("test");
  });

  it("flags unknown capacity", () => {
    const result = rank([candidate()], { capacityNewCustomers: null });
    expect(result.ranked[0].warnings).toEqual(["capacity_unknown"]);
  });

  it("compares the loss limit with losing the full cost", () => {
    expect(reasonsFor({}, { lossLimitCents: 4999 })).toEqual([
      "over_loss_limit",
    ]);
    expect(reasonsFor({}, { lossLimitCents: 5000 })).toBeUndefined();
  });

  it("counts growing losses when each customer loses money", () => {
    const result = rank([candidate()], {
      economics: {
        ...oneTimeOnly,
        oneTime: { revenueCents: 1000, directCostCents: 2000 },
      },
      lossLimitCents: 6000,
    });
    // $50 cost plus $10 lost on each of 5 customers.
    expect(result.excluded[0].evaluation?.worstCaseLossCents).toBe(10000);
    expect(result.excluded[0].reasons).toEqual(["over_loss_limit"]);
  });

  it("says which loss went over the limit, with both amounts", () => {
    const nobody = rank([candidate()], { lossLimitCents: 4000 }).excluded[0];
    expect(
      exclusionText("over_loss_limit", { ...limits, lossLimitCents: 4000 }, nobody.evaluation),
    ).toBe("If nobody signs up, you'd lose $50, more than your $40 limit.");

    const growing = rank([candidate()], {
      economics: {
        ...oneTimeOnly,
        oneTime: { revenueCents: 1000, directCostCents: 2000 },
      },
      lossLimitCents: 6000,
    }).excluded[0];
    expect(
      exclusionText("over_loss_limit", { ...limits, lossLimitCents: 6000 }, growing.evaluation),
    ).toBe(
      "Each new customer costs more to serve than they pay, so you could lose up to $100, more than your $60 limit.",
    );
  });

  it("lists every reason that applies", () => {
    expect(
      reasonsFor(
        { marketingSpendCents: 20000 },
        { capacityNewCustomers: 1, lossLimitCents: 100 },
      ),
    ).toEqual(["over_budget", "over_capacity", "over_loss_limit"]);
  });

  it("treats unknown inputs as missing, not zero", () => {
    expect(
      reasonsFor({
        marketingSpendCents: null,
        extraCostsCents: null,
        customers: { low: 1, base: null, high: 5 },
      }),
    ).toEqual(["spend_missing", "extra_costs_missing", "customers_missing"]);
  });

  it.each([
    { low: 4, base: 3, high: 5 },
    { low: 1, base: 6, high: 5 },
    { low: -1, base: 3, high: 5 },
    { low: 1, base: NaN, high: 5 },
    { low: 1, base: 3, high: Infinity },
  ])("rejects the customer range %o", (customers) => {
    expect(reasonsFor({ customers })).toEqual(["customers_invalid"]);
  });

  it.each([-100, 10.5, NaN])("rejects a cost of %s", (marketingSpendCents) => {
    expect(reasonsFor({ marketingSpendCents })).toEqual(["cost_invalid"]);
  });
});

describe("ranking order", () => {
  const order = (candidates: Candidate[]) =>
    rank(candidates).ranked.map((item) => item.candidate.id);

  it("puts the best base case first", () => {
    expect(
      order([
        candidate({ id: "a" }),
        candidate({ id: "b", customers: { low: 0, base: 4, high: 5 } }),
      ]),
    ).toEqual(["b", "a"]);
  });

  it("breaks a tie with the better downside", () => {
    expect(
      order([
        candidate({ id: "a" }),
        candidate({ id: "b", customers: { low: 2, base: 3, high: 3 } }),
      ]),
    ).toEqual(["b", "a"]);
  });

  it("then with the lower marketing spend", () => {
    expect(
      order([
        candidate({ id: "a" }),
        candidate({ id: "b", marketingSpendCents: 3000, extraCostsCents: 2000 }),
      ]),
    ).toEqual(["b", "a"]);
  });

  it("gives the same result in any input order", () => {
    const [a, b, c] = ["a", "b", "c"].map((id) => candidate({ id }));
    expect(rank([c, a, b])).toEqual(rank([a, b, c]));
    expect(order([c, a, b])).toEqual(["a", "b", "c"]);
  });

  it("does not change its input", () => {
    const candidates = [candidate({ id: "b" }), candidate({ id: "a" })];
    const before = structuredClone(candidates);
    rank(candidates);
    expect(candidates).toEqual(before);
  });
});

describe("recommending no test", () => {
  const losing = { low: 0, base: 1, high: 2 };

  it("offers the cheapest test for evidence when none is profitable", () => {
    const result = rank([
      candidate({ id: "a", customers: losing }),
      candidate({
        id: "b",
        marketingSpendCents: 2000,
        extraCostsCents: 500,
        customers: { low: 0, base: 0, high: 1 },
      }),
    ]);
    expect(result.ranked[0].candidate.id).toBe("a");
    expect(result.decision).toEqual({
      kind: "no_test",
      reason: "none_profitable",
      evidenceOptionId: "b",
    });
  });

  it("never offers an evidence test that breaks a limit", () => {
    const result = rank(
      [
        candidate({ id: "a", customers: losing }),
        // Cheapest, but over capacity.
        candidate({
          id: "b",
          marketingSpendCents: 100,
          extraCostsCents: 0,
          customers: { low: 3, base: 3, high: 3 },
        }),
      ],
      { capacityNewCustomers: 2 },
    );
    expect(result.decision).toMatchObject({ evidenceOptionId: "a" });
  });

  it("treats exactly breaking even as not profitable", () => {
    const result = rank([
      candidate({ marketingSpendCents: 9500, extraCostsCents: 1000 }),
    ]);
    expect(result.ranked[0].evaluation.scenarios.base.netCents).toBe(0);
    expect(result.decision.kind).toBe("no_test");
  });

  it("offers no evidence test when every customer loses money", () => {
    const result = rank([candidate()], {
      economics: {
        ...oneTimeOnly,
        oneTime: { revenueCents: 1000, directCostCents: 1500 },
      },
    });
    expect(result.ranked[0].evaluation.breakEvenCustomers).toBeNull();
    expect(result.decision).toEqual({
      kind: "no_test",
      reason: "customers_unprofitable",
      evidenceOptionId: null,
    });
  });

  it("explains when limits rule everything out", () => {
    expect(rank([candidate()], { budgetCents: 0 }).decision).toEqual({
      kind: "no_test",
      reason: "none_eligible",
      evidenceOptionId: null,
    });
  });
});

describe("incomplete inputs give no advice either way", () => {
  const issuesOf = (...args: Parameters<typeof rank>) => {
    const { decision } = rank(...args);
    return decision.kind === "incomplete" ? decision.issues : decision.kind;
  };

  it("with no candidates or an unknown budget", () => {
    expect(issuesOf([])).toEqual(["no_candidates"]);
    expect(issuesOf([candidate()], { budgetCents: null })).toEqual([
      "budget_missing",
    ]);
  });

  it("with invalid limits", () => {
    for (const bad of [
      { budgetCents: -1 },
      { lossLimitCents: 1.5 },
      { capacityNewCustomers: NaN },
    ])
      expect(issuesOf([candidate()], bad)).toEqual(["limit_invalid"]);
  });

  it("with missing business economics", () => {
    expect(
      issuesOf([], {
        economics: { oneTime: null, recurring: null, recurringShare: null },
      }),
    ).toEqual(["no_plan", "no_candidates"]);
  });

  it("with more than three candidates or repeated ids", () => {
    const four = ["a", "b", "c", "d"].map((id) => candidate({ id }));
    expect(issuesOf(four)).toEqual(["too_many_candidates"]);
    expect(issuesOf([candidate(), candidate()])).toEqual([
      "duplicate_candidate_id",
    ]);
  });

  it("when every candidate has missing inputs", () => {
    const result = rank([candidate({ marketingSpendCents: null })]);
    expect(result.decision).toEqual({
      kind: "incomplete",
      issues: ["no_valid_candidates"],
    });
    expect(result.excluded[0].reasons).toEqual(["spend_missing"]);
  });
});

describe("retention-adjusted ranking", () => {
  const threeMonths = { ...DEFAULT_CONFIG, rankingHorizonMonths: 3 };

  it("is off by default", () => {
    expect(DEFAULT_CONFIG.rankingHorizonMonths).toBe(1);
    const result = rank([candidate()], { economics: recurringOnly });
    expect(result.ranked[0].evaluation.rankingMonths).toBe(1);
  });

  it("follows the owner's choice of 3 months", () => {
    const result = rank([candidate()], {
      economics: recurringOnly,
      rankingMonths: 3,
    });
    // 3 customers x $20 x 3 months - $50 = $130.
    expect(result.ranked[0].evaluation.scenarios.base.netCents).toBe(13000);
    expect(result.ranked[0].evaluation.rankingMonths).toBe(3);
    expect(result.config.rankingHorizonMonths).toBe(3);
  });

  it("asks for retention when the owner picks 3 months without it", () => {
    expect(
      rank([candidate()], {
        economics: withRetention(recurringOnly, null),
        rankingMonths: 3,
      }).decision,
    ).toEqual({
      kind: "incomplete",
      issues: ["retention_needed_for_ranking"],
    });
  });

  it("counts a one-time job once over 3 months too", () => {
    const one = rank([candidate()]).ranked[0].evaluation.scenarios;
    const three = rank([candidate()], { rankingMonths: 3 }).ranked[0]
      .evaluation.scenarios;
    expect(three).toEqual(one);
  });

  it("uses the longer horizon when switched on", () => {
    const result = rank([candidate()], {
      economics: recurringOnly,
      config: threeMonths,
    });
    expect(result.ranked[0].evaluation.scenarios.base.netCents).toBe(13000);
  });

  it("needs a retention estimate", () => {
    expect(
      rank([candidate()], {
        economics: withRetention(recurringOnly, null),
        config: threeMonths,
      }).decision,
    ).toEqual({
      kind: "incomplete",
      issues: ["retention_needed_for_ranking"],
    });
  });
});
