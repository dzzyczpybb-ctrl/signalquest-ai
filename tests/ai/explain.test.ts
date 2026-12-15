import { describe, expect, it } from "vitest";
import {
  explainFacts,
  explanationIsFaithful,
  usesOnlyGivenNumbers,
} from "@/lib/ai/explain";
import { aiSettings } from "@/lib/ai/settings";
import { trashCanSeed } from "@/lib/demo/trash-can";
import { rankCandidates } from "@/lib/engine";

const { business, candidates, neighborhoods } = trashCanSeed;
const result = rankCandidates({
  economics: business.economics,
  limits: business.limits,
  candidates,
});
const areaName = ({ neighborhoodId }: { neighborhoodId: string }) =>
  neighborhoods.find(({ id }) => id === neighborhoodId)!.name;
const facts = explainFacts(result, business.limits, areaName);

describe("the facts given to the AI", () => {
  it("come from the engine, with the recommendation and the downside", () => {
    expect(facts.prompt).toContain('Recommendation: run "Referrals in Woodbridge".');
    expect(facts.prompt).toContain("Likely result $55; low case −$15; high case $125.");
    expect(facts.prompt).toContain("If nobody signs up, the owner loses $50.");
    expect(facts.prompt).toContain('Test 3: "Digital ads in University Park".');
  });
});

describe("the number check", () => {
  it("accepts numbers exactly as given, in any common spelling", () => {
    expect(
      usesOnlyGivenNumbers(
        "Referrals should make about $55 in 30 days, but you could lose −$15 or even $50.",
        facts.allowed,
      ),
    ).toBe(true);
    expect(usesOnlyGivenNumbers("You need 2 customers to break even.", facts.allowed)).toBe(true);
    expect(usesOnlyGivenNumbers("No numbers here at all.", facts.allowed)).toBe(true);
  });

  it("rejects a changed, rounded or invented number", () => {
    expect(usesOnlyGivenNumbers("It should make about $60.", facts.allowed)).toBe(false);
    expect(usesOnlyGivenNumbers("That's $85 more than digital ads.", facts.allowed)).toBe(false);
    expect(usesOnlyGivenNumbers("Expect 7 new customers.", facts.allowed)).toBe(false);
    expect(usesOnlyGivenNumbers("A $1,000 month is possible.", facts.allowed)).toBe(false);
  });

  it("can't catch a wrong claim whose number happens to be real", () => {
    // $70 is the flyer test's cost, not a difference. This is why AI text is
    // labeled "check before using".
    expect(usesOnlyGivenNumbers("That's $70 more than flyers.", facts.allowed)).toBe(true);
  });

  it("rejects percentages, which the facts never give", () => {
    expect(usesOnlyGivenNumbers("A 5% chance of losing money.", facts.allowed)).toBe(false);
  });

  it("throws away the whole explanation if any part fails", () => {
    expect(
      explanationIsFaithful(
        { summary: "Referrals look best at $55.", points: ["You could make $999."] },
        facts.allowed,
      ),
    ).toBe(false);
    expect(
      explanationIsFaithful(
        { summary: "Referrals look best at $55.", points: ["If nobody signs up, you lose $50."] },
        facts.allowed,
      ),
    ).toBe(true);
  });
});

describe("AI settings", () => {
  it("are on only while developing, unless chosen", () => {
    expect(aiSettings({ NODE_ENV: "development" }).provider).toBe("ollama");
    expect(aiSettings({ NODE_ENV: "production" }).provider).toBe("off");
    expect(aiSettings({ NODE_ENV: "production", AI_PROVIDER: "ollama" }).provider).toBe("ollama");
    expect(aiSettings({ NODE_ENV: "development", AI_PROVIDER: "off" }).provider).toBe("off");
    expect(aiSettings({ NODE_ENV: "development", AI_PROVIDER: "typo" }).provider).toBe("off");
  });
});
