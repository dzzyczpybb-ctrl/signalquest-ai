import { z } from "zod";
import { formatCents } from "@/lib/format";

/**
 * Scan codes on flyers. A code opens a small public page with the offer and
 * adds one to that day's count. Nobody's identity is ever stored.
 */

/** 16 random bytes in URL-safe base64: too many to guess. */
export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{22}$/;
export const tokenSchema = z.string().regex(TOKEN_PATTERN);

/** The page a scan opens. */
export const scanPath = (token: string) => `/c/${token}`;
/** Where the page reports a scan. */
export const countPath = (token: string) => `/c/${token}/scan`;
/** What the demos' codes open: a made-up page with no data behind it. */
export const SAMPLE_PATH = "/c/sample";

/** True for the public scan paths, which skip the preview's access code. */
export function isScanRequest(method: string, pathname: string): boolean {
  const parts = pathname.split("/");
  if (parts.length < 3 || parts[0] !== "" || parts[1] !== "c") return false;
  const isRead = method === "GET" || method === "HEAD";
  if (parts.length === 3)
    return isRead && (pathname === SAMPLE_PATH || TOKEN_PATTERN.test(parts[2]));
  return (
    parts.length === 4 &&
    method === "POST" &&
    parts[3] === "scan" &&
    TOKEN_PATTERN.test(parts[2])
  );
}

export const CONTACT_MAX = 120;
export const contactSchema = z.string().trim().max(CONTACT_MAX);

export interface ScanDay {
  day: string;
  scans: number;
}

/** A test's scan code, as its owner sees it. */
export interface FlyerLink {
  /** The full address the code opens. */
  url: string;
  contact: string;
  days: ScanDay[];
}

export const totalScans = (days: ScanDay[]) =>
  days.reduce((sum, { scans }) => sum + scans, 0);

/** What the public page and the flyer show. Only what the owner entered. */
export interface Offer {
  businessName: string;
  serviceType: string;
  promoCode: string;
  contact: string;
  status: "planned" | "running" | "completed" | "cancelled";
  oneTimeCents: number | null;
  recurringCents: number | null;
  cycle: string | null;
}

export const offerSchema: z.ZodType<Offer> = z.object({
  businessName: z.string(),
  serviceType: z.string(),
  promoCode: z.string(),
  contact: z.string(),
  status: z.enum(["planned", "running", "completed", "cancelled"]),
  oneTimeCents: z.number().int().nonnegative().nullable(),
  recurringCents: z.number().int().nonnegative().nullable(),
  cycle: z.string().nullable(),
});

const CYCLE_WORD: Record<string, string> = {
  weekly: "a week",
  biweekly: "every two weeks",
  monthly: "a month",
  quarterly: "every three months",
};

/** The owner's prices in words, such as "One clean: $70". Empty if none is known. */
export function priceLines(
  offer: Pick<Offer, "oneTimeCents" | "recurringCents" | "cycle">,
): string[] {
  const lines: string[] = [];
  if (offer.oneTimeCents !== null)
    lines.push(`One visit: ${formatCents(offer.oneTimeCents)}`);
  if (offer.recurringCents !== null)
    lines.push(
      `Regular service: ${formatCents(offer.recurringCents)} ${CYCLE_WORD[offer.cycle ?? "monthly"] ?? "a month"}`,
    );
  return lines;
}

/** The scanner's own date, in their time zone. */
export function localDay(now = new Date()): string {
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}
