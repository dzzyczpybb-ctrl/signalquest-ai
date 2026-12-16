import { describe, expect, it } from "vitest";
import { emailSchema, newPasswordSchema } from "@/lib/account/credentials";
import { findDemoWorkspace } from "@/lib/demo/workspaces";
import { newId } from "@/lib/id";
import { changeSchema } from "@/lib/workspace/changes";
import type { ExperimentResult, LabCandidate } from "@/lib/workspace/types";

const accepts = (change: unknown) => changeSchema.safeParse(change).success;
const { business } = findDemoWorkspace("lawn-care")!.seed;
const inDays = (days: number) =>
  new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);

const result: ExperimentResult = {
  status: "final",
  marketingSpendCents: 4000,
  extraCostsCents: null,
  exposure: 100,
  leads: null,
  payingCustomers: 3,
  revenueCents: 12000,
  directCostsCents: null,
  attribution: null,
  notes: "",
  endedEarlyConfirmed: null,
};

describe("changes from a browser", () => {
  it("accepts normal ones, with unknown amounts left as null", () => {
    const id = newId();
    expect(accepts({ type: "saveBusiness", business })).toBe(true);
    expect(accepts({ type: "startExperiment", id, date: inDays(0) })).toBe(true);
    expect(accepts({ type: "saveDraftResult", id, result })).toBe(true);
  });

  it("turns down anything it doesn't recognize", () => {
    for (const change of [null, "compare", {}, { type: "deleteEverything" }])
      expect(accepts(change)).toBe(false);
  });

  it("drops anything extra, so a browser can't send its own ranking", () => {
    const change = { type: "compare", at: "", result: { ranked: [] } };
    expect(changeSchema.parse(change)).toEqual({ type: "compare", at: "" });
  });

  it.each([
    ["a negative amount", { marketingSpendCents: -1 }],
    ["part of a cent", { revenueCents: 10.5 }],
    ["part of a customer", { payingCustomers: 1.5 }],
    ["text", { exposure: "100" }],
    ["infinity", { exposure: Infinity }],
    ["notes that are too long", { notes: "x".repeat(501) }],
    ["an unknown attribution", { attribution: "guess" }],
  ])("turns down %s", (_, change) => {
    expect(
      accepts({ type: "saveDraftResult", id: newId(), result: { ...result, ...change } }),
    ).toBe(false);
  });

  it("turns down future dates, with a day's leeway for time zones", () => {
    const start = (date: string) => ({ type: "startExperiment", id: newId(), date });
    expect(accepts(start(inDays(1)))).toBe(true);
    expect(accepts(start(inDays(3)))).toBe(false);
    expect(accepts(start("2026-02-30"))).toBe(false);
  });

  it("turns down ids that aren't UUIDs, and a blank business name", () => {
    expect(accepts({ type: "cancelExperiment", id: "1", date: inDays(0) })).toBe(false);
    expect(
      accepts({ type: "saveBusiness", business: { ...business, name: "  " } }),
    ).toBe(false);
  });
});

describe("a test set up step by step", () => {
  const candidate: LabCandidate = {
    id: newId(),
    channel: "flyer",
    neighborhoodId: newId(),
    marketingSpendCents: 6000,
    extraCostsCents: 0,
    customers: { low: 0, base: 2, high: 4 },
    plannedExposure: 300,
    ownEstimate: null,
  };
  const plan = (change: object = {}) => ({
    type: "planTest",
    candidate,
    ideaId: "bin-day-flyers",
    experimentId: newId(),
    promoCode: "NORTH-7KD",
    at: new Date().toISOString(),
    ...change,
  });

  it("is accepted with an idea from the app's list", () => {
    expect(accepts(plan())).toBe(true);
  });

  it("turns down an idea the app doesn't have", () => {
    expect(accepts(plan({ ideaId: "made-up-idea" }))).toBe(false);
    expect(accepts(plan({ ideaId: "__proto__" }))).toBe(false);
  });

  it("turns down an idea run as a different kind of marketing", () => {
    expect(accepts(plan({ ideaId: "referral-reward" }))).toBe(false);
  });

  it("turns down an area id that isn't a UUID, and a bad promo code", () => {
    expect(
      accepts(plan({ candidate: { ...candidate, neighborhoodId: "north" } })),
    ).toBe(false);
    expect(accepts(plan({ promoCode: "north 7kd" }))).toBe(false);
  });

  it("drops a forecast sent by the browser, so the server works it out", () => {
    const parsed = changeSchema.parse(
      plan({ evaluation: { netCents: 999999 } }),
    );
    expect(parsed).not.toHaveProperty("evaluation");
  });
});

describe("ids", () => {
  it("are valid, different UUIDs", () => {
    const ids = Array.from({ length: 200 }, newId);
    expect(new Set(ids).size).toBe(200);
    for (const id of ids)
      expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe("sign-up details", () => {
  it("tidies email addresses and turns down bad ones", () => {
    expect(emailSchema.parse("  Sam@Example.com ")).toBe("sam@example.com");
    for (const email of ["", "sam", "sam@", `${"a".repeat(250)}@example.com`])
      expect(emailSchema.safeParse(email).success).toBe(false);
  });

  it("limits password length in bytes, which is what the service counts", () => {
    const isOk = (password: string) => newPasswordSchema.safeParse(password).success;
    expect(isOk("123456789")).toBe(false);
    expect(isOk("1234567890")).toBe(true);
    expect(isOk("a".repeat(72))).toBe(true);
    expect(isOk("a".repeat(73))).toBe(false);
    expect(isOk("é".repeat(40))).toBe(false);
  });
});
