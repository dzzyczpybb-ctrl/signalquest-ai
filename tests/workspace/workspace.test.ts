import { describe, expect, it } from "vitest";
import { createDemoStore } from "@/lib/demo/store";
import { demoWorkspaces } from "@/lib/demo/workspaces";
import { lawnCareSeed } from "@/lib/demo/lawn-care";
import { trashCanSeed } from "@/lib/demo/trash-can";
import {
  compareWithForecast,
  observedCac,
  observedNet,
  type ActualTotals,
} from "@/lib/engine";
import { formatCents, formatDate, parseNumber, todayIso } from "@/lib/format";
import { workspaceReducer, type WorkspaceAction } from "@/lib/workspace/reducer";
import {
  activeExperiment,
  candidateErrors,
  comparisonIsStale,
  daysRun,
  evidenceFor,
  knownTotal,
  roughRange,
  shiftTotals,
  suggestionFor,
} from "@/lib/workspace/selectors";
import {
  workspaceSchema,
  type ExperimentResult,
  type Shift,
  type Workspace,
} from "@/lib/workspace/types";

const at = "2026-12-12T10:00:00.000Z";

function run(state: Workspace, ...actions: WorkspaceAction[]): Workspace {
  return actions.reduce(workspaceReducer, state);
}

const plan = (candidateId: string, experimentId = "e1"): WorkspaceAction => ({
  type: "savePlan",
  candidateId,
  experimentId,
  promoCode: "CODE-1",
  at,
});
const start: WorkspaceAction = {
  type: "startExperiment",
  id: "e1",
  date: "2026-11-01",
};
const result: ExperimentResult = {
  status: "draft",
  marketingSpendCents: 4000,
  extraCostsCents: 1000,
  exposure: 20,
  leads: null,
  payingCustomers: 3,
  revenueCents: 15000,
  directCostsCents: 4500,
  attribution: "promo_code",
  notes: "",
  endedEarlyConfirmed: null,
};
const shift: Shift = {
  id: "s1",
  date: "2026-11-02",
  exposure: 10,
  spendCents: 2000,
  leads: 1,
  payingCustomers: 1,
  notes: "",
};

describe("the full journey", () => {
  it("goes from comparison to a learned-from result", () => {
    const state = run(
      trashCanSeed,
      { type: "compare", at },
      plan("trash-a"),
      start,
      { type: "saveShift", id: "e1", shift },
      { type: "saveDraftResult", id: "e1", result },
      { type: "completeExperiment", id: "e1", result, endDate: "2026-11-30" },
    );
    const [experiment] = state.experiments;

    expect(experiment).toMatchObject({
      status: "completed",
      neighborhoodName: "Greenwood (Tustin)",
      result: { status: "final" },
    });
    expect(experiment.forecast.evaluation.scenarios.base.netCents).toBe(15400);
    expect(evidenceFor(state, "referral").used).toEqual(["e1"]);
    expect(suggestionFor(state, trashCanSeed.candidates[0])?.status).toBe(
      "limited_evidence",
    );
    expect(workspaceSchema.safeParse(state).success).toBe(true);
  });

  it("keeps the saved forecast when the business changes later", () => {
    const planned = run(trashCanSeed, { type: "compare", at }, plan("trash-a"));
    const changed = run(planned, {
      type: "saveBusiness",
      business: {
        ...planned.business,
        economics: {
          ...planned.business.economics,
          oneTime: { revenueCents: 9000, directCostCents: 0 },
        },
      },
    });
    expect(changed.experiments[0].forecast).toEqual(
      planned.experiments[0].forecast,
    );
    expect(comparisonIsStale(planned)).toBe(false);
    expect(comparisonIsStale(changed)).toBe(true);
  });
});

describe("mentor review changes", () => {
  const finished = (endDate: string, endedEarlyConfirmed: boolean | null) =>
    run(
      trashCanSeed,
      { type: "compare", at },
      plan("trash-a"),
      start,
      {
        type: "completeExperiment",
        id: "e1",
        result: { ...result, endedEarlyConfirmed },
        endDate,
      },
    );

  it("learns from a test ended early only when the owner says it's over", () => {
    expect(evidenceFor(finished("2026-11-10", true), "referral").used).toEqual(
      ["e1"],
    );
    for (const answer of [false, null])
      expect(evidenceFor(finished("2026-11-10", answer), "referral")).toMatchObject({
        used: [],
        excluded: [{ experimentId: "e1", reasons: ["ended_early"] }],
      });
    // A full 30 days needs no answer.
    expect(evidenceFor(finished("2026-11-30", null), "referral").used).toEqual(
      ["e1"],
    );
  });

  it("treats a comparison saved before the 3-month choice as 30 days", () => {
    const compared = run(trashCanSeed, { type: "compare", at });
    const oldLimits = { ...compared.business.limits };
    delete oldLimits.rankingMonths;
    const old = {
      ...compared,
      business: { ...compared.business, limits: { ...oldLimits, rankingMonths: 1 as const } },
      comparison: { ...compared.comparison!, limits: oldLimits },
    };
    expect(comparisonIsStale(old)).toBe(false);
    const longer = run(old, {
      type: "saveBusiness",
      business: {
        ...old.business,
        limits: { ...old.business.limits, rankingMonths: 3 },
      },
    });
    expect(comparisonIsStale(longer)).toBe(true);
  });

  it("ranks on 3 months when the owner chooses it", () => {
    const longer = run(
      trashCanSeed,
      {
        type: "saveBusiness",
        business: {
          ...trashCanSeed.business,
          limits: { ...trashCanSeed.business.limits, rankingMonths: 3 },
        },
      },
      { type: "compare", at },
    );
    expect(longer.comparison!.result.config.rankingHorizonMonths).toBe(3);
    expect(workspaceSchema.safeParse(longer).success).toBe(true);
  });
});

describe("rules a workspace enforces", () => {
  const compared = run(trashCanSeed, { type: "compare", at });

  it("allows one active experiment at a time", () => {
    const planned = run(compared, plan("trash-a"));
    expect(run(planned, plan("trash-b", "e2"))).toBe(planned);
    const cancelled = run(planned, {
      type: "cancelExperiment",
      id: "e1",
      date: "2026-12-12",
    });
    expect(activeExperiment(cancelled)).toBeUndefined();
    expect(run(cancelled, plan("trash-b", "e2")).experiments).toHaveLength(2);
  });

  it("only plans a test that was ranked", () => {
    expect(run(trashCanSeed, plan("trash-a"))).toBe(trashCanSeed);
    const tight = run(
      {
        ...trashCanSeed,
        business: {
          ...trashCanSeed.business,
          limits: { ...trashCanSeed.business.limits, budgetCents: 5000 },
        },
      },
      { type: "compare", at },
    );
    expect(run(tight, plan("trash-b"))).toBe(tight);
  });

  it("does not change finished results", () => {
    const done = run(compared, plan("trash-a"), start, {
      type: "completeExperiment",
      id: "e1",
      result,
      endDate: "2026-11-30",
    });
    expect(run(done, { type: "saveDraftResult", id: "e1", result })).toBe(done);
    expect(run(done, { type: "saveShift", id: "e1", shift })).toBe(done);
    expect(
      run(done, { type: "cancelExperiment", id: "e1", date: "2026-12-01" }),
    ).toBe(done);
  });

  it("does not finish before it starts", () => {
    const running = run(compared, plan("trash-a"), start);
    expect(
      run(running, {
        type: "completeExperiment",
        id: "e1",
        result,
        endDate: "2026-10-31",
      }),
    ).toBe(running);
  });
});

describe("demo data", () => {
  it.each(demoWorkspaces.map((demo) => [demo.slug, demo] as const))(
    "%s is valid, complete and labeled",
    (_, demo) => {
      expect(workspaceSchema.parse(demo.seed)).toEqual(demo.seed);
      for (const candidate of demo.seed.candidates)
        expect(candidateErrors(candidate)).toEqual({});
      expect(
        run(demo.seed, { type: "compare", at }).comparison?.result.decision
          .kind,
      ).toBe("test");
      expect(demo.dataLabel).toMatch(/illustrative|simulated/i);
      // Nothing in a demo may pass for a real result.
      expect(demo.dataNote).toMatch(/no real results|all simulated/);
    },
  );

  it("shows the engine leaving out a result based on a guess", () => {
    const { used, excluded } = evidenceFor(lawnCareSeed, "flyer");
    expect(used).toEqual(["sim-flyers-maple"]);
    expect(excluded).toEqual([
      { experimentId: "sim-flyers-birch", reasons: ["unreliable_attribution"] },
    ]);
  });
});

describe("demo storage", () => {
  function fakeStorage(initial: Record<string, string> = {}) {
    const items = new Map(Object.entries(initial));
    return {
      items,
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    };
  }

  it("remembers changes, then resets", () => {
    const storage = fakeStorage();
    const store = createDemoStore("a", trashCanSeed, storage);
    store.dispatch({ type: "setCandidates", candidates: [] });
    const reopened = createDemoStore("a", trashCanSeed, storage);
    expect(reopened.getSnapshot().workspace.candidates).toEqual([]);
    reopened.reset();
    expect(reopened.getSnapshot().workspace).toBe(trashCanSeed);
    expect(storage.items.size).toBe(0);
  });

  it("keeps the two demos apart", () => {
    const storage = fakeStorage();
    createDemoStore("a", trashCanSeed, storage).dispatch({
      type: "setCandidates",
      candidates: [],
    });
    const other = createDemoStore("b", lawnCareSeed, storage);
    expect(other.getSnapshot().workspace).toBe(lawnCareSeed);
  });

  it.each(["not json", "{}", '{"version":99}'])(
    "starts fresh when saved data is unusable: %s",
    (text) => {
      const storage = fakeStorage({ "signalquest-demo:a": text });
      expect(
        createDemoStore("a", trashCanSeed, storage).getSnapshot().workspace,
      ).toBe(trashCanSeed);
    },
  );

  it("keeps working, and says so, when the browser blocks storage", () => {
    const storage = fakeStorage();
    storage.setItem = () => {
      throw new Error("blocked");
    };
    const store = createDemoStore("a", trashCanSeed, storage);
    store.dispatch({ type: "setCandidates", candidates: [] });
    expect(store.getSnapshot()).toMatchObject({
      saved: false,
      workspace: { candidates: [] },
    });
  });
});

describe("actual results", () => {
  const actual: ActualTotals = {
    marketingSpendCents: 4000,
    extraCostsCents: 1000,
    payingCustomers: 3,
    revenueCents: 15000,
    directCostsCents: 4500,
  };

  it("subtracts every cost from revenue", () => {
    expect(observedNet(actual)).toBe(5500);
    expect(observedCac(actual)).toBe(1333);
  });

  it.each([
    "marketingSpendCents",
    "extraCostsCents",
    "revenueCents",
    "directCostsCents",
  ] as const)("is unknown when %s is unknown", (key) => {
    expect(observedNet({ ...actual, [key]: null })).toBeNull();
  });

  it("has no cost per customer without customers", () => {
    expect(observedCac({ ...actual, payingCustomers: 0 })).toBeNull();
    expect(observedCac({ ...actual, payingCustomers: null })).toBeNull();
  });

  it("is placed against the forecast range, including its ends", () => {
    expect(compareWithForecast(0, [1, 3, 5])).toBe("below");
    expect(compareWithForecast(1, [1, 3, 5])).toBe("within");
    expect(compareWithForecast(5, [1, 3, 5])).toBe("within");
    expect(compareWithForecast(6, [1, 3, 5])).toBe("above");
    // Losing money per customer turns the range around.
    expect(compareWithForecast(-200, [-100, -300, -500])).toBe("within");
    expect(compareWithForecast(null, [1, 3, 5])).toBeNull();
  });
});

describe("accepting a suggestion", () => {
  const flyers = lawnCareSeed.candidates[0];

  it("does not count the same results twice", () => {
    const first = suggestionFor(lawnCareSeed, flyers)!;
    const accepted = {
      ...flyers,
      customers: first.suggestion!,
      ownEstimate: { low: 2, base: 4, high: 7 },
    };
    expect(suggestionFor(lawnCareSeed, accepted)).toEqual(first);
  });
});

describe("knownTotal", () => {
  it("is unknown, not zero, when nothing is known", () => {
    expect(knownTotal([null, null])).toEqual({ total: null, missing: 2 });
    expect(knownTotal([])).toEqual({ total: null, missing: 0 });
  });

  it("adds known values, including a real zero, and counts the gaps", () => {
    expect(knownTotal([5, null, -2])).toEqual({ total: 3, missing: 1 });
    expect(knownTotal([0])).toEqual({ total: 0, missing: 0 });
  });
});

describe("helpers", () => {
  it("adds up shifts, keeping unknowns unknown", () => {
    expect(
      shiftTotals([shift, { ...shift, id: "s2", leads: null }]),
    ).toEqual({
      exposure: 20,
      spendCents: 4000,
      leads: null,
      payingCustomers: 2,
    });
  });

  it("counts both the first and last day", () => {
    expect(daysRun("2026-11-01", "2026-11-30")).toBe(30);
    expect(daysRun("2026-11-01", null)).toBeNull();
  });

  it("gives a rough range in the right order, even for zero", () => {
    expect(roughRange(3.2)).toEqual({ low: 1, base: 3, high: 6 });
    expect(roughRange(0)).toEqual({ low: 0, base: 0, high: 1 });
  });

  it("formats money and dates", () => {
    expect(formatCents(120000)).toBe("$1,200");
    expect(formatCents(1333)).toBe("$13.33");
    expect(formatCents(-1500)).toBe("−$15");
    expect(formatCents(null)).toBe("Unknown");
    expect(formatDate("2026-12-01")).toBe("Dec 1, 2026");
    expect(todayIso(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });

  it("reads typed numbers without confusing blank and zero", () => {
    expect(parseNumber("", "money")).toBeNull();
    expect(parseNumber("0", "money")).toBe(0);
    expect(parseNumber("$1,200.50", "money")).toBe(120050);
    expect(parseNumber("19.99", "money")).toBe(1999);
    expect(parseNumber("3.5", "decimal")).toBe(3.5);
    for (const bad of ["-5", "abc", ".", "1.2.3", "1e5", "9999999"])
      expect(parseNumber(bad, "money")).toBeUndefined();
    expect(parseNumber("3.5", "whole")).toBeUndefined();
  });
});
