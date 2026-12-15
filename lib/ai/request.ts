import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { getUser } from "@/lib/dal/session";
import { isWithinLimit, visitorAddress, type LIMITS } from "@/lib/security/rate-limit";

/** What the AI routes answer. Failures say only which kind. */
export type AiReply<T> =
  | ({ status: "ok" } & T)
  | { status: "off" | "busy" | "failed" | "invalid" };

export const aiReply = <T>(body: AiReply<T>, status = 200) =>
  NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

/**
 * Reads the request and counts a try. Null means it was turned away, with the
 * reply to send. JSON only, which a form on another site can't send.
 */
export async function acceptAiRequest<T>(
  request: NextRequest,
  schema: z.ZodType<T>,
  limit: keyof typeof LIMITS,
): Promise<{ ok: true; input: T } | { ok: false; reply: NextResponse }> {
  if (!request.headers.get("content-type")?.startsWith("application/json"))
    return { ok: false, reply: aiReply({ status: "invalid" }, 415) };
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return { ok: false, reply: aiReply({ status: "invalid" }, 400) };

  const user = await getUser();
  const who = user ? `user:${user.id}` : `address:${await visitorAddress()}`;
  if (!(await isWithinLimit(limit, who)))
    return { ok: false, reply: aiReply({ status: "busy" }, 429) };
  return { ok: true, input: parsed.data };
}
