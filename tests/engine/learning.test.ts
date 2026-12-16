import { describe, expect, it } from "vitest";
import {
  RULE_VERSION,
  customerPercentiles,
  updateEstimate,
  type LearningInput,
  type ObservedResult,
} from "../../lib/engine";
import { observed } from "./fixtures";

const input: LearningInput = {
  businessId: "b1",
  channel: "flyer",
  ownerEstimate: { low: 1, base: 3, high: 5 },
  plannedExposure: 200,
  results: [],
};

function learn(results: ObservedResult[], overrides = {}) {
  return updateEstimate({ ...input, ...overrides, results });
}

function repeated(count: number, overrides: Partial<ObservedResult> = {}) {
  return Array.from({ length: count }, (_, index) =>
    observed({ experimentId: `x${index}`, ...overrides }),
  );
}

describe("which results count", () => {
  it.each<[string, Partial<ObservedResult>, string[]]>([
    ["a draft", { resultStatus: "draft" }, ["not_final"]],
    ["a cancelled test", { experimentStatus: "cancelled" }, ["not_completed"]],
    ["a running test", { experimentStatus: "running" }, ["not_completed"]],
    ["a planned test", { experimentStatus: "planned" }, ["not_completed"]],
    ["unknown customers", { payingCustomers: null }, ["customers_unknown"]],
    ["unknown exposure", { exposure: null }, ["exposure_unknown"]],
    ["zero exposure", { exposure: 0 }, ["invalid_data"]],
    ["negative customers", { payingCustomers: -1 }, ["invalid_data"]],
    ["fractional customers", { payingCustomers: 1.5 }, ["invalid_data"]],
    ["a guess", { attribution: "estimate" }, ["unreliable_attribution"]],
    ["another method", { attribution: "other" }, ["unreliable_attribution"]],
    ["no method", { attribution: null }, ["unreliable_attribution"]],
    ["another channel", { channel: "referral" }, ["other_channel"]],
    ["another business", { businessId: "b2" }, ["other_business"]],
    ["an unknown duration", { ranFullPeriod: null }, ["duration_unknown"]],
    [
      "dates that run backwards",
      { ranFullPeriod: false, startDate: "2026-05-02", endDate: "2026-05-01" },
      ["duration_unknown"],
    ],
    [
      "an impossible date",
      { ranFullPeriod: false, startDate: "2026-02-30", endDate: "2026-04-01" },
      ["duration_unknown"],
    ],
  ])("excludes %s and says why", (_, overrides, reasons) => {
    const result = learn([observed(overrides)]);
    expect(result.status).toBe("no_evidence");
    expect(result.suggestion).toBeNull();
    expect(result.used).toEqual([]);
    expect(result.excluded).toEqual([{ experimentId: "x1", reasons }]);
  });

  it.each(["promo_code", "qr", "asked_customer"] as const)(
    "accepts attribution by %s",
    (attribution) => {
      expect(learn([observed({ attribution })]).used).toEqual(["x1"]);
    },
  );

  it("accepts a short campaign the owner says is over, and flags it", () => {
    const result = learn([
      observed({
        ranFullPeriod: false,
        endedEarlyConfirmed: true,
        startDate: "2026-05-01",
        endDate: "2026-05-10",
      }),
    ]);
    expect(result.used).toEqual(["x1"]);
    expect(result.shortRuns).toEqual(["x1"]);
  });

  it.each([false, null])(
    "leaves out a short campaign unless the owner says it's over (%s)",
    (endedEarlyConfirmed) => {
      const result = learn([
        observed({
          ranFullPeriod: false,
          endedEarlyConfirmed,
          startDate: "2026-05-01",
          endDate: "2026-05-10",
        }),
      ]);
      expect(result.used).toEqual([]);
      expect(result.excluded).toEqual([
        { experimentId: "x1", reasons: ["ended_early"] },
      ]);
    },
  );

  it("counts an experiment once", () => {
    const result = learn([observed(), observed()]);
    expect(result.used).toEqual(["x1"]);
    expect(result.excluded).toEqual([
      { experimentId: "x1", reasons: ["duplicate"] },
    ]);
  });

  it("counts a campaign that won nobody", () => {
    const result = learn([observed({ payingCustomers: 0 })]);
    expect(result.used).toEqual(["x1"]);
    expect(result.expectedCustomers).toBeLessThan(3);
  });

  it("is not affected by excluded results", () => {
    const good = repeated(2);
    const bad = observed({
      experimentId: "bad",
      payingCustomers: 500,
      attribution: "estimate",
    });
    expect(learn([...good, bad]).suggestion).toEqual(learn(good).suggestion);
  });
});

describe("updating the estimate", () => {
  it("combines the estimate and results by hand-checked amounts", () => {
    // Range 1 to 5 gives sd 1.56, so 3 / 1.56^2 = 1.23 imaginary campaigns.
    const campaigns = 3 / (4 / 2.563103131) ** 2;
    const result = learn([observed({ payingCustomers: 6 })]);
    expect(result.expectedCustomers).toBeCloseTo(
      (campaigns * 3 + 6) / (campaigns + 1),
      6,
    );
    expect(result.ownerEstimateWeight).toBeCloseTo(
      campaigns / (campaigns + 1),
      6,
    );
  });

  it("scales results to the planned size", () => {
    // 4 customers per 200 households is 8 per 400.
    const result = learn(repeated(200), { plannedExposure: 400 });
    expect(result.expectedCustomers).toBeCloseTo(8, 0);
  });

  it("moves from the owner's estimate toward results as they build up", () => {
    const expected = [1, 2, 5, 20, 200].map(
      (count) =>
        learn(repeated(count, { payingCustomers: 10 })).expectedCustomers!,
    );
    expect(expected[0]).toBeGreaterThan(3);
    for (let i = 1; i < expected.length; i++)
      expect(expected[i]).toBeGreaterThan(expected[i - 1]);
    expect(expected.at(-1)).toBeCloseTo(10, 0);

    const weights = [1, 5, 20].map(
      (count) => learn(repeated(count)).ownerEstimateWeight,
    );
    expect(weights[0]).toBeGreaterThan(weights[1]);
    expect(weights[1]).toBeGreaterThan(weights[2]);
  });

  it("caps an overconfident estimate at two campaigns", () => {
    const result = learn([observed()], {
      ownerEstimate: { low: 3, base: 3, high: 3 },
    });
    expect(result.ownerEstimateWeight).toBeCloseTo(2 / 3, 10);
  });

  it("gives a wider owner range less weight", () => {
    const weight = (high: number) =>
      learn([observed()], { ownerEstimate: { low: 0, base: 3, high } })
        .ownerEstimateWeight;
    expect(weight(12)).toBeLessThan(weight(6));
  });

  it("can move away from a zero estimate", () => {
    const result = learn(repeated(5), {
      ownerEstimate: { low: 0, base: 0, high: 0 },
    });
    expect(result.suggestion!.base).toBeGreaterThan(0);
  });

  it("keeps an honest range even with a lot of evidence", () => {
    const { low, base, high } = learn(repeated(200)).suggestion!;
    expect(low).toBeLessThan(base);
    expect(high).toBeGreaterThan(base);
  });

  it("labels one result as limited evidence", () => {
    expect(learn(repeated(1)).status).toBe("limited_evidence");
    expect(learn(repeated(2)).status).toBe("updated");
  });

  it("leaves the owner's estimate alone", () => {
    const frozen = Object.freeze({ low: 1, base: 3, high: 5 });
    learn(repeated(3), { ownerEstimate: frozen });
    expect(frozen).toEqual({ low: 1, base: 3, high: 5 });
  });

  it("records the rule version", () => {
    expect(learn([]).ruleVersion).toBe(RULE_VERSION);
  });
});

describe("the likely number is the average", () => {
  it("suggests the average to one decimal, and gives the middle beside it", () => {
    const result = learn(repeated(3, { payingCustomers: 1 }));
    const { suggestion, expectedCustomers, middleCustomers } = result;
    expect(suggestion!.base).toBe(Math.round(expectedCustomers! * 10) / 10);
    expect(Number.isInteger(middleCustomers)).toBe(true);
    expect(suggestion!.low).toBeLessThanOrEqual(suggestion!.base);
    expect(suggestion!.high).toBeGreaterThanOrEqual(suggestion!.base);
  });

  it("sits above the middle when sign-ups are few", () => {
    // Small counts are skewed: the odd good run pulls the average up.
    const result = learn(repeated(3, { payingCustomers: 1 }));
    expect(result.middleCustomers).toBe(1);
    expect(result.suggestion!.base).toBeGreaterThan(1);
  });
});

describe("past tests that differ widen the range", () => {
  const planned = {
    plannedNeighborhoodId: "zone-a",
    plannedStartDate: "2026-07-01",
  };
  const alike = {
    neighborhoodId: "zone-a",
    startDate: "2026-06-10",
    payingCustomers: 10,
  };
  const spread = (results: ObservedResult[]) => {
    const { low, high } = learn(results, planned).suggestion!;
    return high - low;
  };

  it("doesn't change anything for results like the planned test", () => {
    const result = learn(repeated(4, alike), planned);
    expect(result.unlike).toEqual([]);
    expect(result).toEqual(learn(repeated(4, alike)));
  });

  it.each([
    ["another area", { ...alike, neighborhoodId: "zone-b" }],
    ["another season", { ...alike, startDate: "2026-01-10" }],
    // Same rate per household, but more than double the size.
    ["a much bigger test", { ...alike, exposure: 900, payingCustomers: 45 }],
  ])("widens the range for %s, keeping the average", (_, differs) => {
    const result = learn(repeated(3, differs), planned);
    expect(result.unlike).toEqual(["x0", "x1", "x2"]);
    // The same results with nothing to compare against.
    expect(result.expectedCustomers).toBe(
      learn(repeated(3, differs)).expectedCustomers,
    );
    expect(spread(repeated(3, differs))).toBeGreaterThan(
      spread(repeated(3, alike)),
    );
  });

  it("widens more for each extra difference", () => {
    const area = { ...alike, neighborhoodId: "zone-b" };
    const both = { ...area, startDate: "2026-01-10" };
    expect(spread(repeated(5, both))).toBeGreaterThan(
      spread(repeated(5, area)),
    );
  });

  it("stays wide however many unlike results there are", () => {
    const area = { ...alike, neighborhoodId: "zone-b" };
    expect(spread(repeated(200, area))).toBeGreaterThan(
      spread(repeated(200, alike)),
    );
  });

  it("ignores what isn't known", () => {
    expect(learn(repeated(2), planned).unlike).toEqual([]);
  });
});

describe("inputs it cannot use", () => {
  it.each([null, 0, -5, NaN, Infinity])(
    "refuses a planned exposure of %s",
    (plannedExposure) => {
      const result = learn([observed()], { plannedExposure });
      expect(result.status).toBe("invalid_input");
      expect(result.suggestion).toBeNull();
    },
  );

  it("refuses an estimate that is out of order", () => {
    expect(
      learn([observed()], { ownerEstimate: { low: 5, base: 3, high: 1 } })
        .status,
    ).toBe("invalid_input");
  });

  it("refuses to stretch results to an unrealistic size", () => {
    const result = learn([observed({ payingCustomers: 900, exposure: 1 })], {
      plannedExposure: 100_000,
      ownerEstimate: { low: 0, base: 1, high: 90 },
    });
    expect(result.status).toBe("out_of_range");
    expect(result.suggestion).toBeNull();
  });
});

describe("customerPercentiles", () => {
  it("matches a geometric distribution worked out by hand", () => {
    // Shape 1, mean 1 gives P(count <= k) = 1 - 0.5^(k + 1).
    expect(customerPercentiles(1, 1, [0.1, 0.5, 0.74, 0.76, 0.9])).toEqual([
      0, 0, 1, 2, 3,
    ]);
  });

  it("stays accurate for large counts", () => {
    const [low, median, high] = customerPercentiles(1e9, 5000, [0.1, 0.5, 0.9]);
    const spread = 1.28155 * Math.sqrt(5000);
    expect(median).toBeCloseTo(5000, -1);
    expect(Math.abs(high - low - 2 * spread)).toBeLessThan(3);
  });
});
