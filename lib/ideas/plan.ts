import {
  rankCandidates,
  type CustomerRange,
  type RankingResult,
} from "@/lib/engine";
import { roughRange, suggestionFor } from "@/lib/workspace/selectors";
import type { LabCandidate, Workspace } from "@/lib/workspace/types";
import type { Idea } from "./catalog";

/**
 * A test being set up one step at a time. Numbers stay null until the owner or
 * "Plan it for me" fills them in, because unknown is never zero.
 */
export interface PlanDraft {
  id: string;
  ideaId: string;
  neighborhoodId: string;
  /** Homes or offers. Unused for ideas measured by spend. */
  reach: number | null;
  marketingSpendCents: number | null;
  extraCostsCents: number | null;
  customers: { low: number | null; base: number | null; high: number | null };
  /** Where the customer guess came from, so the screen can say so. */
  guessFrom: "starter" | "past" | "owner" | null;
  /** The starting guess, kept when past results replaced it. */
  ownEstimate: CustomerRange | null;
}

export function emptyDraft(id: string, idea: Idea): PlanDraft {
  return {
    id,
    ideaId: idea.id,
    neighborhoodId: "",
    reach: null,
    marketingSpendCents: null,
    extraCostsCents: null,
    customers: { low: null, base: null, high: null },
    guessFrom: null,
    ownEstimate: null,
  };
}

export function toCandidate(draft: PlanDraft, idea: Idea): LabCandidate {
  return {
    id: draft.id,
    channel: idea.channel,
    neighborhoodId: draft.neighborhoodId,
    marketingSpendCents: draft.marketingSpendCents,
    extraCostsCents: draft.extraCostsCents,
    customers: draft.customers,
    plannedExposure: idea.starter.kind === "reach" ? draft.reach : null,
    ownEstimate: draft.ownEstimate,
  };
}

/**
 * The area to suggest: one of the owner's own that hasn't been tested yet, the
 * one with the most homes first. Falls back to any area in use.
 */
export function suggestArea(state: Workspace): string {
  const tested = new Set(
    state.experiments
      .filter(({ status }) => status !== "cancelled")
      .map(({ neighborhoodId }) => neighborhoodId),
  );
  const open = state.neighborhoods.filter(({ excluded }) => !excluded);
  const byHomes = [...open].sort(
    (a, b) =>
      (b.households ?? -1) - (a.households ?? -1) ||
      a.name.localeCompare(b.name),
  );
  return (byHomes.find(({ id }) => !tested.has(id)) ?? byHomes[0])?.id ?? "";
}

/** Homes in an area, when known. */
function homesIn(state: Workspace, neighborhoodId: string): number | null {
  return (
    state.neighborhoods.find(({ id }) => id === neighborhoodId)?.households ??
    null
  );
}

/** Spend for a reach idea at a given size. */
export function spendFor(idea: Idea, reach: number): number | null {
  if (idea.starter.kind !== "reach") return null;
  const { centsEach, fixedCents } = idea.starter;
  return Math.round(reach * centsEach.value + fixedCents.value);
}

/**
 * First customer guess from the idea's starter rates. Low and high are half and
 * double the likely value, the same rule of thumb as "Help me estimate".
 */
export function starterGuess(
  idea: Idea,
  reach: number | null,
  spendCents: number | null,
): CustomerRange | null {
  const { starter } = idea;
  const enquiries =
    starter.kind === "reach"
      ? reach === null
        ? null
        : (reach * starter.contactsPerHundred.value) / 100
      : spendCents === null
        ? null
        : spendCents / starter.centsPerEnquiry.value;
  if (enquiries === null) return null;
  return roughRange((enquiries * starter.signUpsOfTen.value) / 10);
}

/** Uses past results on this kind of marketing instead, when there are any. */
function withPastResults(
  state: Workspace,
  draft: PlanDraft,
  idea: Idea,
  guess: CustomerRange,
): PlanDraft {
  const own = { ...draft, customers: guess, guessFrom: "starter" as const };
  const learning = suggestionFor(state, toCandidate(own, idea));
  if (!learning?.suggestion) return { ...own, ownEstimate: null };
  return {
    ...own,
    customers: learning.suggestion,
    guessFrom: "past",
    ownEstimate: guess,
  };
}

/**
 * Fills in a whole first draft for an idea: an area, a size that fits the
 * budget, costs and a customer guess. Everything can be changed afterwards.
 */
export function planForMe(
  state: Workspace,
  idea: Idea,
  id: string,
  neighborhoodId: string = suggestArea(state),
): PlanDraft {
  const budget = state.business.limits.budgetCents;
  const { starter } = idea;
  const draft: PlanDraft = {
    ...emptyDraft(id, idea),
    neighborhoodId,
    extraCostsCents: starter.extraCostsCents,
  };

  if (starter.kind === "reach") {
    let reach = starter.reach.value ?? homesIn(state, neighborhoodId) ?? 200;
    const homes = homesIn(state, neighborhoodId);
    if (homes !== null && idea.channel === "flyer") reach = Math.min(reach, homes);
    let spend = spendFor(idea, reach)!;
    // Shrink the test to fit the budget when each home or offer costs money.
    if (budget !== null && spend > budget && starter.centsEach.value > 0) {
      reach = Math.max(
        1,
        Math.floor((budget - starter.fixedCents.value) / starter.centsEach.value),
      );
      spend = spendFor(idea, reach)!;
    }
    draft.reach = reach;
    draft.marketingSpendCents = spend;
  } else {
    draft.marketingSpendCents =
      budget === null
        ? starter.spendCents.value
        : Math.min(starter.spendCents.value, budget);
  }

  const guess = starterGuess(idea, draft.reach, draft.marketingSpendCents);
  return guess ? withPastResults(state, draft, idea, guess) : draft;
}

/** Re-guesses customers after the owner changes the size or spend. */
export function reguess(
  state: Workspace,
  draft: PlanDraft,
  idea: Idea,
): PlanDraft {
  if (draft.guessFrom === "owner") return draft;
  const guess = starterGuess(idea, draft.reach, draft.marketingSpendCents);
  if (!guess)
    return {
      ...draft,
      customers: { low: null, base: null, high: null },
      guessFrom: null,
      ownEstimate: null,
    };
  return withPastResults(state, draft, idea, guess);
}

/** The engine's verdict on one draft. */
export function checkDraft(
  state: Workspace,
  draft: PlanDraft,
  idea: Idea,
): RankingResult {
  const { economics, limits } = state.business;
  return rankCandidates({
    economics,
    limits,
    candidates: [toCandidate(draft, idea)],
  });
}

/**
 * For "Plan it for me" before an idea is chosen: lets the engine rank the
 * good first ideas, each with its starter plan, and returns the best draft.
 * When none is expected to pay off, returns the cheapest way to learn.
 */
export function bestStarter(
  state: Workspace,
  ideas: readonly Idea[],
  newId: () => string,
): { draft: PlanDraft; idea: Idea; result: RankingResult } | null {
  if (!suggestArea(state)) return null;
  // The engine breaks exact ties by id, so the new ids are handed out in sorted
  // order. Equal results then always give the idea listed first, not a random
  // one, and the ids stay the kind an account accepts.
  const ids = ideas.map(() => newId()).sort();
  const drafts = ideas.map((idea, index) => ({
    idea,
    draft: planForMe(state, idea, ids[index]),
  }));
  if (drafts.length === 0) return null;
  const { economics, limits } = state.business;
  const result = rankCandidates({
    economics,
    limits,
    candidates: drafts.map(({ draft, idea }) => toCandidate(draft, idea)),
  });
  const { decision } = result;
  const chosenId =
    decision.kind === "test"
      ? decision.candidateId
      : decision.kind === "no_test"
        ? decision.evidenceOptionId
        : null;
  const chosen = drafts.find(({ draft }) => draft.id === chosenId);
  return chosen ? { ...chosen, result } : null;
}
