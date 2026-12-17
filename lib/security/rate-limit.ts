import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { secretKey, takeAttempt } from "@/lib/supabase/admin";

const MINUTE = 60;
const HOUR = 60 * MINUTE;

/**
 * How many tries each person gets. An hour can touch five 15-minute windows, so
 * one address can make up to 50 sign-in tries in it. An account allows more, so
 * one attacker can't lock an owner out of their own account.
 */
export const LIMITS = {
  "preview-code": { tries: 10, seconds: 15 * MINUTE },
  "sign-in": { tries: 10, seconds: 15 * MINUTE },
  "sign-in-account": { tries: 75, seconds: HOUR },
  "sign-up": { tries: 10, seconds: HOUR },
  "reset-email": { tries: 10, seconds: HOUR },
  "reset-email-account": { tries: 3, seconds: HOUR },
  "change-password": { tries: 10, seconds: 15 * MINUTE },
  "confirm-password": { tries: 10, seconds: 15 * MINUTE },
  "save-change": { tries: 300, seconds: 5 * MINUTE },
  // Each answer keeps the computer busy for a while.
  "ai-explain": { tries: 20, seconds: HOUR },
  "ai-wording": { tries: 20, seconds: HOUR },
  // Each one uses two of the monthly free searches.
  "ai-ideas": { tries: 6, seconds: HOUR },
  // One phone scanning the same flyer again counts once in a while, and one
  // address can't pump up many flyers' counts.
  scan: { tries: 1, seconds: 6 * HOUR },
  "scan-any": { tries: 30, seconds: HOUR },
} as const;

/**
 * Counts one try by `who`, an address, email or user id. Those are scrambled
 * before they are stored. If counting fails the answer is no, so the limits
 * can't be avoided by breaking them.
 */
export async function isWithinLimit(
  action: keyof typeof LIMITS,
  who: string,
): Promise<boolean> {
  const { tries, seconds } = LIMITS[action];
  const scrambled = createHmac("sha256", secretKey())
    .update(`${action}:${who}`)
    .digest("base64url");
  const { data, error } = await takeAttempt(
    `${action}:${scrambled}`,
    tries,
    seconds,
  );
  if (error) console.error(`Limits: counting failed (${error.code || "unknown"})`);
  return data === true;
}

/**
 * Where the request came from. Vercel sets these headers itself. Anywhere else,
 * visitors could make them up, so check this again before changing hosts.
 */
export async function visitorAddress(): Promise<string> {
  const list = await headers();
  const address =
    list.get("x-real-ip") ?? list.get("x-forwarded-for")?.split(",")[0] ?? "";
  // One home or phone holds a whole block of the longer IPv6 addresses.
  return address.trim().split(":").slice(0, 4).join(":");
}
