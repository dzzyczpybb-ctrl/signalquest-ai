import { describe, expect, it } from "vitest";
import {
  composeWording,
  tidyWording,
  wordingProblem,
  wordingPrompt,
  type WordingFacts,
} from "@/lib/ai/wording";
import { findIdea } from "@/lib/ideas/catalog";

const facts: WordingFacts = {
  channel: "flyer",
  idea: findIdea("bin-day-flyers")!,
  serviceType: "Trash-can cleaning",
  areaName: "Woodbridge",
  highlight: "",
};
const fine = {
  headline: "Clean bins for Woodbridge",
  body: "We wash and deodorize your trash cans right after pickup.",
  callToAction: "Book your first clean today.",
};

describe("the facts given to the AI", () => {
  it("say what to write and where, with no prices", () => {
    const prompt = wordingPrompt(facts);
    expect(prompt).toContain("Neighborhood: Woodbridge.");
    expect(prompt).toContain("printed flyer");
    expect(prompt).not.toMatch(/\$|\d/);
  });

  it("include the owner's own words only when given", () => {
    expect(wordingPrompt(facts)).not.toContain("The owner says");
    expect(wordingPrompt({ ...facts, highlight: "Family-owned" })).toContain('"Family-owned"');
  });
});

describe("the wording check", () => {
  it("accepts plain words", () => {
    expect(wordingProblem(fine, facts)).toBeNull();
  });

  it("turns down any number, price or address, which the app adds itself", () => {
    expect(wordingProblem({ ...fine, body: "Only 20 dollars." }, facts)).toBe("a number");
    expect(wordingProblem({ ...fine, headline: "Save big %" }, facts)).not.toBeNull();
    expect(wordingProblem({ ...fine, callToAction: "Visit www.cleanbins.com" }, facts)).not.toBeNull();
  });

  it("turns down a claim or offer the owner didn't make", () => {
    expect(wordingProblem({ ...fine, body: "Licensed and insured cleaners." }, facts)).toBe(
      'a claim ("licensed")',
    );
    expect(wordingProblem({ ...fine, headline: "Your first clean is free" }, facts)).toBe(
      'a claim ("free")',
    );
    expect(wordingProblem({ ...fine, body: "We use eco-friendly soap." }, facts)).not.toBeNull();
    expect(wordingProblem({ ...fine, body: "The best in town." }, facts)).toBe('a claim ("best")');
  });

  it("allows the owner's own claim, in their words", () => {
    const own = { ...facts, highlight: "Licensed and insured" };
    expect(wordingProblem({ ...fine, body: "Licensed and insured cleaners." }, own)).toBeNull();
  });

  it("doesn't mistake part of a word for a claim", () => {
    expect(wordingProblem({ ...fine, body: "Bins freed of smells, safely." }, facts)).toBeNull();
    expect(wordingProblem({ ...fine, body: "Ideal for busy households." }, facts)).toBeNull();
  });
});

describe("putting the flyer together", () => {
  it("adds the saved price and promo code itself, never the AI", () => {
    const text = composeWording(fine, {
      channel: "flyer",
      promoCode: "WOOD-4821",
      economics: {
        oneTime: { revenueCents: 5000, directCostCents: 1500 },
        recurring: null,
        recurringShare: null,
      },
      businessName: "Shiny Bins",
    });
    expect(text).toBe(
      [
        "Clean bins for Woodbridge",
        "",
        "We wash and deodorize your trash cans right after pickup.",
        "",
        "Price: $50 for one visit. Use code WOOD-4821 when you book.",
        "",
        "Book your first clean today.",
        "Shiny Bins · [your phone number or website]",
      ].join("\n"),
    );
  });

  it("names a plan's price per cycle, and asks referrals to mention the code", () => {
    const text = composeWording(fine, {
      channel: "referral",
      promoCode: "NORTH-1",
      economics: {
        oneTime: null,
        recurring: {
          revenuePerCycleCents: 2500,
          directCostPerCycleCents: 500,
          cycle: "monthly",
          expectedRetentionMonths: 8,
        },
        recurringShare: 1,
      },
      businessName: "",
    });
    expect(text).toContain("Price: $25 every month. Mention code NORTH-1 when you book.");
    expect(text).toContain("Your business name · [your phone number or website]");
  });
});

describe("tidying the wording", () => {
  it("turns exclamation marks into full stops, and drops one ending a headline", () => {
    expect(
      tidyWording({ headline: "Fresh bins!", body: "So clean!! Really.", callToAction: "Book now!" }),
    ).toEqual({ headline: "Fresh bins", body: "So clean. Really.", callToAction: "Book now." });
  });
});
