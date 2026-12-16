import { z } from "zod";
import type {
  BusinessEconomics,
  BusinessLimits,
  Evaluation,
  RankingResult,
} from "@/lib/engine";

/**
 * The data behind every workspace screen. The demo keeps it in the browser;
 * real accounts load the same shape from the database.
 */

const cents = z.number().int().nonnegative().nullable();
const count = z.number().int().nonnegative().nullable();
/** An estimate or distance, which doesn't have to be whole. */
const amount = z.number().nonnegative().nullable();
const isoDate = z.iso.date();

export const channelSchema = z.enum(["referral", "flyer", "digital_ad"]);
export const attributionSchema = z.enum([
  "promo_code",
  "qr",
  "asked_customer",
  "estimate",
  "other",
]);

export const economicsSchema: z.ZodType<BusinessEconomics> = z.object({
  oneTime: z.object({ revenueCents: cents, directCostCents: cents }).nullable(),
  recurring: z
    .object({
      revenuePerCycleCents: cents,
      directCostPerCycleCents: cents,
      cycle: z.enum(["weekly", "biweekly", "monthly", "quarterly"]),
      expectedRetentionMonths: z.number().min(1).nullable(),
    })
    .nullable(),
  recurringShare: z.number().min(0).max(1).nullable(),
});

export const limitsSchema: z.ZodType<BusinessLimits> = z.object({
  budgetCents: cents,
  capacityNewCustomers: count,
  lossLimitCents: cents,
  rankingMonths: z.union([z.literal(1), z.literal(3)]).optional(),
});

export const businessSchema = z.object({
  id: z.string().min(1),
  name: z.string().max(80),
  serviceType: z.string().max(80),
  zip: z.string().max(10),
  radiusMiles: amount,
  economics: economicsSchema,
  limits: limitsSchema,
});

export const neighborhoodSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
  notes: z.string().max(500),
  households: count,
  excluded: z.boolean(),
  /** The neighborhood this is on the map. Null if it was typed in by hand. */
  mapZoneId: z.string().max(60).nullable().default(null),
});

export const labCandidateSchema = z.object({
  id: z.string().min(1),
  channel: channelSchema,
  neighborhoodId: z.string(),
  marketingSpendCents: cents,
  extraCostsCents: cents,
  customers: z.object({ low: amount, base: amount, high: amount }),
  /** Households reached or offers made. Digital ads use spend instead. */
  plannedExposure: count,
  /**
   * The owner's own estimate, kept when they accept a suggestion made from past
   * results. Learning starts from this, so results are never counted twice.
   */
  ownEstimate: z
    .object({ low: z.number(), base: z.number(), high: z.number() })
    .nullable(),
});

/** Engine output is saved exactly as produced, so only its presence is checked. */
const snapshot = <T>() =>
  z.custom<T>((value) => typeof value === "object" && value !== null);

export const comparisonSchema = z.object({
  createdAt: z.string(),
  economics: economicsSchema,
  limits: limitsSchema,
  candidates: z.array(labCandidateSchema),
  result: snapshot<RankingResult>(),
});

export const shiftSchema = z.object({
  id: z.string().min(1),
  date: isoDate,
  exposure: count,
  spendCents: cents,
  leads: count,
  payingCustomers: count,
  notes: z.string().max(300),
});

export const resultSchema = z.object({
  status: z.enum(["draft", "final"]),
  marketingSpendCents: cents,
  extraCostsCents: cents,
  exposure: count,
  leads: count,
  payingCustomers: count,
  revenueCents: cents,
  directCostsCents: cents,
  attribution: attributionSchema.nullable(),
  notes: z.string().max(500),
  /**
   * For a test finished before its 30 days: true when the owner confirmed no
   * more customers could come from it. Missing in results saved before it existed.
   */
  endedEarlyConfirmed: z.boolean().nullable().default(null),
});

export const experimentSchema = z.object({
  id: z.string().min(1),
  channel: channelSchema,
  neighborhoodId: z.string(),
  neighborhoodName: z.string(),
  status: z.enum(["planned", "running", "completed", "cancelled"]),
  createdAt: z.string(),
  startDate: isoDate.nullable(),
  endDate: isoDate.nullable(),
  promoCode: z.string(),
  /** Frozen when the plan is saved. Never edited afterwards. */
  forecast: z.object({
    ruleVersion: z.string(),
    economics: economicsSchema,
    marketingSpendCents: z.number(),
    extraCostsCents: z.number(),
    plannedExposure: count,
    evaluation: snapshot<Evaluation>(),
    /** The idea from lib/ideas, when the test was set up step by step. */
    idea: z.string().max(40).optional(),
  }),
  shifts: z.array(shiftSchema),
  result: resultSchema.nullable(),
});

/** A street the owner marketed on. Never who lives there or who signed up. */
export const coveredStreetSchema = z.object({
  /** An area on the map and a street in it, from public/map/streets. */
  id: z.string().min(1).max(200),
  date: isoDate,
});

export const workspaceSchema = z.object({
  version: z.literal(1),
  business: businessSchema,
  neighborhoods: z.array(neighborhoodSchema),
  candidates: z.array(labCandidateSchema),
  comparison: comparisonSchema.nullable(),
  experiments: z.array(experimentSchema),
  /** Demos saved before streets could be marked have none. */
  streets: z.array(coveredStreetSchema).default([]),
});

export type Business = z.infer<typeof businessSchema>;
export type Neighborhood = z.infer<typeof neighborhoodSchema>;
export type LabCandidate = z.infer<typeof labCandidateSchema>;
export type Comparison = z.infer<typeof comparisonSchema>;
export type Shift = z.infer<typeof shiftSchema>;
export type ExperimentResult = z.infer<typeof resultSchema>;
export type Experiment = z.infer<typeof experimentSchema>;
export type CoveredStreet = z.infer<typeof coveredStreetSchema>;
export type Workspace = z.infer<typeof workspaceSchema>;
