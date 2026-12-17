import { describe, expect, it } from "vitest";
import { lawnCareSeed } from "@/lib/demo/lawn-care";
import { trashCanSeed } from "@/lib/demo/trash-can";
import { DEFAULT_CONFIG } from "@/lib/engine";
import { IDEAS, SOURCES, findIdea, FREE_TIPS } from "@/lib/ideas/catalog";
import {
  bestStarter,
  checkDraft,
  planForMe,
  reguess,
  starterGuess,
  suggestArea,
  toCandidate,
} from "@/lib/ideas/plan";
import { workspaceReducer } from "@/lib/workspace/reducer";
import { candidateErrors } from "@/lib/workspace/selectors";
import { workspaceSchema, type Workspace } from "@/lib/workspace/types";

const idea = (id: string) => findIdea(id)!;
let counter = 0;
const nextId = () => `id-${++counter}`;
const at = "2026-12-14T10:00:00.000Z";

describe("idea list", () => {
  it("has unique ids and only known sources", () => {
    expect(new Set(IDEAS.map(({ id }) => id)).size).toBe(IDEAS.length);
    const used = [
      ...IDEAS.flatMap(({ sources }) => sources),
      ...FREE_TIPS.flatMap(({ sources }) => sources),
    ];
    for (const source of used) expect(SOURCES[source]).toBeDefined();
    for (const { url } of Object.values(SOURCES))
      expect(url).toMatch(/^https:\/\//);
  });

  it("says where every starter number comes from", () => {
    for (const { starter } of IDEAS) {
      const numbers =
        starter.kind === "reach"
          ? [
              starter.reach,
              starter.centsEach,
              starter.fixedCents,
              starter.contactsPerHundred,
              starter.signUpsOfTen,
            ]
          : [starter.spendCents, starter.centsPerEnquiry, starter.signUpsOfTen];
      for (const number of numbers) {
        const isZero = number.value === 0;
        // A number from a guide names it; a guess says it's ours.
        if (!isZero) expect(number.note.length).toBeGreaterThan(0);
        if (number.source) expect(SOURCES[number.source]).toBeDefined();
      }
    }
  });

  it("keeps few enough good first ideas for the engine to rank at once", () => {
    const first = IDEAS.filter(({ goodFirst }) => goodFirst);
    expect(first.length).toBeGreaterThan(0);
    expect(first.length).toBeLessThanOrEqual(DEFAULT_CONFIG.maxCandidates);
  });

  it("measures ads by spend and everything else by people reached", () => {
    for (const { channel, starter, unit } of IDEAS) {
      expect(starter.kind).toBe(channel === "digital_ad" ? "spend" : "reach");
      expect(unit === null).toBe(channel === "digital_ad");
    }
  });
});

describe("plan it for me", () => {
  it("fills in a plan the engine can check, for every idea", () => {
    for (const each of IDEAS) {
      const draft = planForMe(trashCanSeed, each, nextId());
      expect(candidateErrors(toCandidate(draft, each))).toEqual({});
      expect(checkDraft(trashCanSeed, draft, each).decision.kind).not.toBe(
        "incomplete",
      );
    }
  });

  it("works out the starting guess in the open", () => {
    // 200 homes, 1 in 100 get in touch, 3 in 10 of them sign up: 0.6.
    expect(starterGuess(idea("bin-day-flyers"), 200, null)).toEqual({
      low: 0,
      base: 1,
      high: 2,
    });
    // $100 at $30 an enquiry, 3 in 10 sign up: 1.
    expect(starterGuess(idea("google-local-ads"), null, 10000)).toEqual({
      low: 0,
      base: 1,
      high: 2,
    });
    expect(starterGuess(idea("bin-day-flyers"), null, null)).toBeNull();
  });

  it("never plans more than the budget when the test can shrink", () => {
    const small: Workspace = {
      ...trashCanSeed,
      business: {
        ...trashCanSeed.business,
        limits: { ...trashCanSeed.business.limits, budgetCents: 1500 },
      },
    };
    const flyers = planForMe(small, idea("bin-day-flyers"), nextId());
    expect(flyers.marketingSpendCents).toBeLessThanOrEqual(1500);
    expect(flyers.reach).toBe(75);
    const ads = planForMe(small, idea("nextdoor-ad"), nextId());
    expect(ads.marketingSpendCents).toBe(1500);
  });

  it("reaches every home in the area for the HOA newsletter", () => {
    const draft = planForMe(trashCanSeed, idea("hoa-newsletter"), nextId());
    const area = trashCanSeed.neighborhoods.find(
      ({ id }) => id === draft.neighborhoodId,
    )!;
    expect(draft.reach).toBe(area.households);
  });

  it("suggests the untested area with the most homes", () => {
    expect(suggestArea(trashCanSeed)).toBe("zone-b"); // Northwood, not tiny Greenwood
    // Every open lawn-care area has been tested, so it takes the biggest.
    expect(suggestArea(lawnCareSeed)).toBe("maple-ridge");
    expect(suggestArea({ ...trashCanSeed, neighborhoods: [] })).toBe("");
  });

  it("uses past results when there are some, and keeps the starting guess", () => {
    const flyers = idea("bin-day-flyers");
    const draft = planForMe(lawnCareSeed, flyers, nextId());
    expect(draft.guessFrom).toBe("past");
    expect(draft.ownEstimate).toEqual(starterGuess(flyers, draft.reach, null));
    expect(draft.customers).not.toEqual(draft.ownEstimate);

    const fresh = planForMe(trashCanSeed, flyers, nextId());
    expect(fresh.guessFrom).toBe("starter");
    expect(fresh.ownEstimate).toBeNull();
  });

  it("leaves the owner's own guess alone when the size changes", () => {
    const flyers = idea("bin-day-flyers");
    const draft = {
      ...planForMe(trashCanSeed, flyers, nextId()),
      customers: { low: 2, base: 4, high: 9 },
      guessFrom: "owner" as const,
    };
    expect(reguess(trashCanSeed, { ...draft, reach: 900 }, flyers).customers).toEqual(
      { low: 2, base: 4, high: 9 },
    );
    const starter = { ...draft, guessFrom: "starter" as const, reach: 1000 };
    expect(reguess(trashCanSeed, starter, flyers).customers.base).toBe(3);
  });

  it("lets the engine pick among the good first ideas", () => {
    const best = bestStarter(
      trashCanSeed,
      IDEAS.filter(({ goodFirst }) => goodFirst),
      nextId,
    )!;
    expect(best.idea.goodFirst).toBe(true);
    const { decision } = best.result;
    // At $68 a customer, one sign-up covers a cheap first test.
    expect(decision.kind).toBe("test");
    // Flyers and referral cards tie at +$28, so the one listed first wins,
    // every time, whatever ids are made.
    for (let i = 0; i < 5; i++)
      expect(
        bestStarter(trashCanSeed, IDEAS.filter(({ goodFirst }) => goodFirst), () =>
          crypto.randomUUID(),
        )!.idea.id,
      ).toBe(best.idea.id);
    expect(best.idea.id).toBe("bin-day-flyers");
    // With a customer worth only $5, cautious guesses pay off nowhere, so it
    // offers the cheapest way to learn, and says so.
    const thin = {
      ...trashCanSeed,
      business: {
        ...trashCanSeed.business,
        economics: {
          ...trashCanSeed.business.economics,
          oneTime: { revenueCents: 1500, directCostCents: 1000 },
        },
      },
    };
    const cheap = bestStarter(thin, IDEAS.filter(({ goodFirst }) => goodFirst), nextId)!;
    expect(cheap.result.decision.kind).toBe("no_test");
    if (cheap.result.decision.kind === "no_test")
      expect(cheap.result.decision.evidenceOptionId).toBe(cheap.draft.id);
    expect(bestStarter({ ...trashCanSeed, neighborhoods: [] }, IDEAS.slice(0, 3), nextId)).toBeNull();
  });
});

describe("saving a plan set up step by step", () => {
  const flyers = idea("bin-day-flyers");
  const planned = (state: Workspace, draftId = nextId()) => {
    const draft = planForMe(state, flyers, draftId);
    return workspaceReducer(state, {
      type: "planTest",
      candidate: toCandidate(draft, flyers),
      ideaId: flyers.id,
      experimentId: "new-test",
      promoCode: "NORTH-ACD",
      at,
    });
  };

  it("freezes the forecast with the idea, and leaves the comparison alone", () => {
    const next = planned(trashCanSeed);
    const experiment = next.experiments.at(-1)!;
    expect(experiment).toMatchObject({
      id: "new-test",
      channel: "flyer",
      status: "planned",
      neighborhoodName: "Northwood",
      promoCode: "NORTH-ACD",
    });
    expect(experiment.forecast.idea).toBe("bin-day-flyers");
    expect(experiment.forecast.marketingSpendCents).toBe(4000);
    expect(next.candidates).toBe(trashCanSeed.candidates);
    expect(next.comparison).toBe(trashCanSeed.comparison);
    // It survives being saved and read back.
    expect(workspaceSchema.parse(next).experiments.at(-1)!.forecast.idea).toBe(
      "bin-day-flyers",
    );
  });

  it("refuses a second test while one is under way", () => {
    const once = planned(trashCanSeed);
    expect(planned(once)).toBe(once);
  });

  it("refuses a plan the engine leaves out", () => {
    const draft = {
      ...planForMe(trashCanSeed, flyers, nextId()),
      marketingSpendCents: 99_900,
    };
    const next = workspaceReducer(trashCanSeed, {
      type: "planTest",
      candidate: toCandidate(draft, flyers),
      ideaId: flyers.id,
      experimentId: "too-big",
      promoCode: "NORTH-ACD",
      at,
    });
    expect(next).toBe(trashCanSeed);
  });

  it("refuses a plan without a real area", () => {
    const draft = { ...planForMe(trashCanSeed, flyers, nextId()), neighborhoodId: "gone" };
    const next = workspaceReducer(trashCanSeed, {
      type: "planTest",
      candidate: toCandidate(draft, flyers),
      ideaId: flyers.id,
      experimentId: "nowhere",
      promoCode: "NORTH-ACD",
      at,
    });
    expect(next).toBe(trashCanSeed);
  });

  it("reads old saves that have no idea", () => {
    const old = workspaceSchema.parse(lawnCareSeed);
    expect(old.experiments.every(({ forecast }) => forecast.idea === undefined)).toBe(
      true,
    );
  });
});
