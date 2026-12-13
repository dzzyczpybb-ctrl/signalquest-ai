/** Skips letters and digits that are easy to misread on a flyer. */
const CLEAR_CHARACTERS = "ACDEFHJKMNPRTWXY3479";

function randomText(length: number): string {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(length)),
    (byte) => CLEAR_CHARACTERS[byte % CLEAR_CHARACTERS.length],
  ).join("");
}

/**
 * A random UUID, which is what the database uses. Built by hand because
 * crypto.randomUUID() is missing on plain http, such as when testing on a phone.
 */
export function newId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
  return [[0, 4], [4, 6], [6, 8], [8, 10], [10, 16]]
    .map(([from, to]) => hex.slice(from, to).join(""))
    .join("-");
}

/** A short code for customers to mention, such as MAPLE-7KD. */
export function newPromoCode(areaName: string): string {
  const area = areaName
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 5);
  return `${area || "SQ"}-${randomText(3)}`;
}
