import type { Channel } from "./types";

/**
 * Stored with every saved recommendation. Change it whenever a formula, a
 * default or an ordering rule changes, so old forecasts stay explainable.
 */
export const RULE_VERSION = "1.0.0";

export type AttributionMethod =
  | "promo_code"
  | "qr"
  | "asked_customer"
  | "estimate"
  | "other";

export interface EngineConfig {
  maxCandidates: number;
  /**
   * Months of contribution used for ranking. 1 is the 30-day default. Raising
   * it turns on retention-adjusted ranking, which the mentor has not approved.
   */
  rankingHorizonMonths: number;
  projectionHorizonsMonths: readonly number[];
  learning: {
    /** The owner's estimate never counts for more than this many planned campaigns. */
    maxPriorCampaigns: number;
    /** Stand-in for a zero base estimate, so that evidence can still move it. */
    minPriorCustomers: number;
    /** Below this many usable results, evidence is labeled limited. */
    minQualifyingResults: number;
    trustedAttribution: readonly AttributionMethod[];
  };
}

/** Pending mentor review. See docs/DECISIONS.md. */
export const DEFAULT_CONFIG: EngineConfig = {
  maxCandidates: 3,
  rankingHorizonMonths: 1,
  projectionHorizonsMonths: [1, 3, 6, 12],
  learning: {
    maxPriorCampaigns: 2,
    minPriorCustomers: 0.5,
    minQualifyingResults: 2,
    trustedAttribution: ["promo_code", "qr", "asked_customer"],
  },
};

/** What "exposure" counts for each channel when learning from results. */
export const EXPOSURE_UNIT: Record<Channel, string> = {
  flyer: "households reached",
  digital_ad: "dollars spent",
  referral: "referral offers made",
};
