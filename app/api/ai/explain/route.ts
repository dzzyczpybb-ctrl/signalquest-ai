import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  EXPLAIN_SYSTEM,
  explainFacts,
  explanationIsFaithful,
  explanationSchema,
  type Explanation,
} from "@/lib/ai/explain";
import { writeWithAi } from "@/lib/ai/writer";
import { getUser } from "@/lib/dal/session";
import { rankCandidates } from "@/lib/engine";
import { isWithinLimit, visitorAddress } from "@/lib/security/rate-limit";
import {
  economicsSchema,
  labCandidateSchema,
  limitsSchema,
} from "@/lib/workspace/types";

/**
 * Explains a comparison in plain words. A route rather than a Server Action,
 * because answers are slow and actions wait for each other, which would hold up
 * saving. The ranking is worked out again here, so a browser can't send its
 * own numbers for the AI to repeat.
 */

const requestSchema = z.object({
  economics: economicsSchema,
  limits: limitsSchema,
  candidates: z.array(labCandidateSchema).min(1).max(3),
  areas: z
    .array(z.object({ id: z.string().max(100), name: z.string().trim().max(80) }))
    .max(20),
});

export type ExplainReply =
  | { status: "ok"; explanation: Explanation }
  | { status: "off" | "busy" | "failed" | "invalid" };

const reply = (body: ExplainReply, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

export async function POST(request: NextRequest) {
  // A form on another site can't send JSON, so this also blocks cross-site use.
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return reply({ status: "invalid" }, 415);
  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply({ status: "invalid" }, 400);

  const user = await getUser();
  const who = user ? `user:${user.id}` : `address:${await visitorAddress()}`;
  if (!(await isWithinLimit("ai-explain", who))) return reply({ status: "busy" }, 429);

  const { economics, limits, candidates, areas } = parsed.data;
  const result = rankCandidates({ economics, limits, candidates });
  if (result.decision.kind === "incomplete") return reply({ status: "invalid" }, 400);
  const areaName = ({ neighborhoodId }: { neighborhoodId: string }) =>
    areas.find(({ id }) => id === neighborhoodId)?.name || "an area";
  const { prompt, allowed } = explainFacts(result, limits, areaName);

  // A second try often fixes a slip. After that, nothing is better than wrong.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const written = await writeWithAi({
      system: EXPLAIN_SYSTEM,
      prompt,
      schema: explanationSchema,
      // The first try sticks closest to the facts; the second words it differently.
      temperature: attempt === 0 ? 0 : 0.5,
    });
    if (!written.ok) {
      if (written.why === "off") return reply({ status: "off" });
      if (written.why !== "unreadable") return reply({ status: "failed" });
      continue;
    }
    if (explanationIsFaithful(written.value, allowed))
      return reply({ status: "ok", explanation: written.value });
    console.error("AI: an explanation used a number it wasn't given");
  }
  return reply({ status: "failed" });
}
