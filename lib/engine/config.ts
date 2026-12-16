import type { Channel } from "./types";

/**
 * Stored with every saved recommendation. Change it whenever a formula, a
 * default or an ordering rule changes, so old forecasts stay explainable.
 */
export const RULE_VERSION = "1.1.0";

export type AttributionMethod =
  | "promo_code"
  | "qr"
  | "asked_customer"
  | "estimate"
  | "other";

export interface EngineConfig {
  maxCandidates: number;
  /**
   * Months of contribution used for ranking. 1 is the 30-day default. An owner
   * with recurring customers can choose 3 in Settings (mentor review,
   * 2026-12-16), which overrides this through BusinessLimits.rankingMonths.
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
    /**
     * Extra uncertainty in the sign-up rate for each way past results differ
     * from the planned test (another area, another season, a very different
     * size), as a coefficient of variation. 0.25 means each difference could
     * move the rate by about a quarter. Our own starting assumption: the mentor
     * asked for wider ranges, not this number.
     */
    differenceSpread: number;
  };
}

/** Reviewed by the mentor on 2026-12-16. See docs/DECISIONS.md. */
export const DEFAULT_CONFIG: EngineConfig = {
  maxCandidates: 3,
  rankingHorizonMonths: 1,
  projectionHorizonsMonths: [1, 3, 6, 12],
  learning: {
    maxPriorCampaigns: 2,
    minPriorCustomers: 0.5,
    minQualifyingResults: 2,
    trustedAttribution: ["promo_code", "qr", "asked_customer"],
    differenceSpread: 0.25,
  },
};

/** What "exposure" counts for each channel when learning from results. */
export const EXPOSURE_UNIT: Record<Channel, string> = {
  flyer: "households reached",
  digital_ad: "dollars spent",
  referral: "referral offers made",
};
