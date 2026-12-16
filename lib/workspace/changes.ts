import { z } from "zod";
import { DEFAULT_CONFIG } from "@/lib/engine";
import { findIdea } from "@/lib/ideas/catalog";
import { isMapZone } from "@/lib/map/irvine";
import { isStreet } from "@/lib/map/street-ids";
import { MOST_AT_ONCE } from "./account-store";
import type { WorkspaceAction } from "./reducer";
import {
  businessSchema,
  labCandidateSchema,
  neighborhoodSchema,
  resultSchema,
  shiftSchema,
  type Workspace,
} from "./types";

const DAY_MS = 86_400_000;
const id = z.uuid();
const promoCode = z.string().regex(/^[A-Z0-9]{1,5}-[A-Z0-9]{3}$/);

/** Today or earlier. Allows a day's leeway, because time zones differ. */
const pastDate = z.iso
  .date()
  .refine((date) => Date.parse(date) <= Date.now() + DAY_MS);

/** What a browser may ask a real account to do. Nothing in it is trusted. */
export const changeSchema: z.ZodType<WorkspaceAction> = z.discriminatedUnion(
  "type",
  [
    z.object({
      type: z.literal("saveBusiness"),
      business: businessSchema.extend({
        name: z.string().trim().min(1).max(80),
      }),
    }),
    z.object({
      type: z.literal("saveNeighborhood"),
      neighborhood: neighborhoodSchema.extend({
        id,
        mapZoneId: z.string().refine(isMapZone).nullable().default(null),
      }),
    }),
    z.object({
      type: z.literal("setCandidates"),
      candidates: z
        .array(
          labCandidateSchema.extend({ id, neighborhoodId: z.string().max(36) }),
        )
        .max(DEFAULT_CONFIG.maxCandidates),
    }),
    z.object({ type: z.literal("compare"), at: z.string() }),
    z.object({
      type: z.literal("savePlan"),
      candidateId: id,
      experimentId: id,
      promoCode,
      at: z.string(),
    }),
    z
      .object({
        type: z.literal("planTest"),
        candidate: labCandidateSchema.extend({ id, neighborhoodId: id }),
        ideaId: z.string().max(40),
        experimentId: id,
        promoCode,
        at: z.string(),
      })
      // Only an idea from the app's own list, run the way that idea is run.
      .refine(
        ({ ideaId, candidate }) =>
          findIdea(ideaId)?.channel === candidate.channel,
      ),
    z.object({ type: z.literal("startExperiment"), id, date: pastDate }),
    z.object({ type: z.literal("cancelExperiment"), id, date: pastDate }),
    z.object({
      type: z.literal("saveShift"),
      id,
      shift: shiftSchema.extend({ id, date: pastDate }),
    }),
    z.object({ type: z.literal("removeShift"), id, shiftId: id }),
    z.object({ type: z.literal("saveDraftResult"), id, result: resultSchema }),
    z
      .object({
        type: z.literal("markStreets"),
        // More than any one area has, so a whole shift fits.
        ids: z.array(z.string().refine(isStreet)).min(1).max(400),
        date: pastDate.nullable(),
      })
      // Clearing sends the ids in an address, which can't be that long.
      .refine(({ ids, date }) => date !== null || ids.length <= MOST_AT_ONCE),
    z.object({
      type: z.literal("completeExperiment"),
      id,
      result: resultSchema,
      endDate: pastDate,
    }),
  ],
);

/** What happened to a change sent to the server. */
export type ChangeOutcome =
  | { status: "saved" }
  /** Not allowed or out of date. `workspace` is what is really stored. */
  | { status: "rejected"; message: string; workspace: Workspace }
  | { status: "signedOut" };
