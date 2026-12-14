import { describe, expect, it } from "vitest";
import { lawnCareSeed } from "@/lib/demo/lawn-care";
import { trashCanSeed } from "@/lib/demo/trash-can";
import { observedNet } from "@/lib/engine";
import { workspaceReducer } from "@/lib/workspace/reducer";
import {
  costByChannel,
  runningTotal,
  testProgress,
  totalsOf,
} from "@/lib/workspace/totals";
import type { Experiment, Shift } from "@/lib/workspace/types";
import {
  customerWorth,
  tryNumbers,
  type WhatIf,
} from "@/lib/workspace/what-if";

const done = lawnCareSeed.experiments.filter(
  ({ status }) => status === "completed",
);
const withResult = (
  experiment: Experiment,
  change: Partial<NonNullable<Experiment["result"]>>,
): Experiment => ({
  ...experiment,
  result: { ...experiment.result!, ...change },
});

describe("totals from finished tests", () => {
  it("adds up what each test really made", () => {
    const sum = done.reduce((total, { result }) => total + observedNet(result!)!, 0);
    expect(totalsOf(done).net).toEqual({ total: sum, missing: 0 });
    expect(runningTotal(done).at(-1)!.actualCents).toBe(sum);
  });

  it("goes in date order, whatever order the tests are in", () => {
    const dates = runningTotal([...done].reverse()).map(
      ({ experiment }) => experiment.endDate,
    );
    expect(dates).toEqual([...dates].sort());
  });

  it("leaves unknown results out of both lines instead of counting them as 0", () => {
    const [first, ...rest] = done;
    const tests = [withResult(first, { revenueCents: null }), ...rest];
    expect(runningTotal(tests)).toEqual(runningTotal(rest));
    expect(totalsOf(tests).net.missing).toBe(1);
    expect(totalsOf(tests).madeMoney.of).toBe(done.length - 1);
  });

  it("needs both spend and customers for a cost per customer", () => {
    const [first, second] = done;
    const tests = [withResult(first, { payingCustomers: null }), second];
    expect(totalsOf(tests).costPerCustomer).toEqual(
      totalsOf([second]).costPerCustomer,
    );
  });

  it("has no cost per customer when nobody signed up", () => {
    const [test] = costByChannel([withResult(done[0], { payingCustomers: 0 })]);
    expect(test).toMatchObject({ cents: null, customers: 0, tests: 1 });
  });

  it("knows nothing without tests", () => {
    expect(runningTotal([])).toEqual([]);
    expect(costByChannel([])).toEqual([]);
    expect(totalsOf([])).toMatchObject({
      worstNetCents: null,
      madeMoney: { count: 0, of: 0 },
    });
  });
});

const compared = workspaceReducer(trashCanSeed, {
  type: "compare",
  at: "2026-12-12T10:00:00.000Z",
}).comparison!;

describe("progress of a running test", () => {
  const shift = (change: Partial<Shift>): Shift => ({
    id: "s",
    date: "2026-12-01",
    exposure: 10,
    spendCents: 1000,
    leads: null,
    payingCustomers: 1,
    notes: "",
    ...change,
  });
  const running = (shifts: Shift[]): Experiment => ({
    ...done[0],
    status: "running",
    startDate: "2026-12-01",
    endDate: null,
    result: null,
    shifts,
  });
  const { breakEvenCustomers } = done[0].forecast.evaluation;

  it("counts down to break-even and stops at zero", () => {
    expect(testProgress(running([]), "2026-12-01")).toMatchObject({
      day: 1,
      isOver: false,
      toBreakEven: breakEvenCustomers,
    });
    const many = running([shift({ payingCustomers: 500 })]);
    expect(testProgress(many, "2026-12-01").toBreakEven).toBe(0);
  });

  it("treats a blank as unknown, not zero", () => {
    const blank = running([shift({ payingCustomers: null })]);
    const { customers, toBreakEven } = testProgress(blank, "2026-12-01");
    expect(customers).toMatchObject({ logged: null, isMinimum: true });
    expect(toBreakEven).toBeNull();
  });

  it("says when the 30 days are up", () => {
    expect(testProgress(running([]), "2026-12-30").isOver).toBe(false);
    expect(testProgress(running([]), "2026-12-31").isOver).toBe(true);
  });
});

describe("trying out different numbers", () => {
  const trialFor = (id: string): WhatIf => {
    const candidate = compared.candidates.find((item) => item.id === id)!;
    return {
      candidateId: id,
      likely: candidate.customers.base!,
      marketingSpendCents: candidate.marketingSpendCents!,
      worthCents: customerWorth(compared.economics)!,
    };
  };

  it("gives the real comparison back when nothing is changed", () => {
    for (const { id } of compared.candidates)
      expect(tryNumbers(compared, trialFor(id))).toEqual(compared.result);
  });

  it("uses the engine's own sums for changed numbers", () => {
    const [{ id }] = compared.candidates;
    const trial = {
      ...trialFor(id),
      likely: 6,
      marketingSpendCents: 5000,
      worthCents: 2000,
    };
    const item = tryNumbers(compared, trial).ranked.find(
      ({ candidate }) => candidate.id === id,
    )!;
    const extra = item.candidate.extraCostsCents!;
    expect(item.evaluation.scenarios.base.netCents).toBe(6 * 2000 - 5000 - extra);
  });

  it("applies the owner's limits to what is tried", () => {
    const [{ id }] = compared.candidates;
    const trial = { ...trialFor(id), marketingSpendCents: 100_000_00 };
    const left = tryNumbers(compared, trial).excluded;
    expect(left.map(({ candidate }) => candidate.id)).toEqual([id]);
    expect(left[0].reasons).toContain("over_budget");
  });

  it("never goes below zero customers or changes the saved comparison", () => {
    const before = structuredClone(compared);
    const [{ id }] = compared.candidates;
    const { ranked, excluded } = tryNumbers(compared, {
      ...trialFor(id),
      likely: 0,
      worthCents: -500,
    });
    const item = [...ranked, ...excluded].find(
      ({ candidate }) => candidate.id === id,
    )!;
    expect(item.candidate.customers.low).toBe(0);
    expect(item.evaluation!.scenarios.high.netCents).toBeLessThan(0);
    expect(compared).toEqual(before);
  });
});
