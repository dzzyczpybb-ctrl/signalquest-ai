import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { isScanRequest } from "@/lib/scans/shared";

/**
 * The private preview's access code. Everything except the page that asks for
 * the code, and flyers' public scan pages, stays closed until the browser holds
 * a signed pass.
 */

export const GATE_PATH = "/preview-access";
export const GATE_ENTER_PATH = "/preview-access/enter";
export const GATE_COOKIE = "signalquest-preview";
export const GATE_SECONDS = 14 * 24 * 60 * 60;
/** Shorter codes are treated as missing, which keeps the site closed. */
export const MIN_CODE = 16;

type Gate =
  | { state: "off" }
  /** Online without a proper code. Nobody gets in, rather than everybody. */
  | { state: "broken" }
  | { state: "on"; code: string };

export function previewGate(
  code = process.env.PREVIEW_ACCESS_CODE,
  isDevelopment = process.env.NODE_ENV === "development",
): Gate {
  const trimmed = code?.trim() ?? "";
  if (trimmed.length >= MIN_CODE) return { state: "on", code: trimmed };
  return { state: isDevelopment && !trimmed ? "off" : "broken" };
}

// Both sides are hashed first, so the comparison takes the same time whatever
// was typed and however long it is.
const hash = (text: string) => createHash("sha256").update(text).digest();

export function codeMatches(code: string, typed: string): boolean {
  return timingSafeEqual(hash(code), hash(typed.trim()));
}

// Signed with the code itself, so changing the code cancels every pass.
const sign = (code: string, expires: string) =>
  createHmac("sha256", code).update(`preview:${expires}`).digest("base64url");

export function createPass(code: string, now = Date.now()): string {
  const expires = String(now + GATE_SECONDS * 1000);
  return `${expires}.${sign(code, expires)}`;
}

export function passIsValid(
  code: string,
  pass: string | undefined,
  now = Date.now(),
): boolean {
  const [expires, signature, ...rest] = pass?.split(".") ?? [];
  if (!expires || !signature || rest.length > 0) return false;
  return (
    timingSafeEqual(hash(signature), hash(sign(code, expires))) &&
    Number(expires) > now
  );
}

/**
 * The only requests answered without a pass: the access code page, and the
 * public page a flyer's scan code opens, which shows only what the flyer prints.
 */
export function isGateRequest(method: string, pathname: string): boolean {
  return (
    (pathname === GATE_PATH && (method === "GET" || method === "HEAD")) ||
    (pathname === GATE_ENTER_PATH && method === "POST") ||
    isScanRequest(method, pathname)
  );
}
