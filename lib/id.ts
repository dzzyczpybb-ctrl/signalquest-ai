/** Skips letters and digits that are easy to misread on a flyer. */
const CLEAR_CHARACTERS = "ACDEFHJKMNPRTWXY3479";

function randomText(length: number): string {
  return Array.from(
    crypto.getRandomValues(new Uint8Array(length)),
    (byte) => CLEAR_CHARACTERS[byte % CLEAR_CHARACTERS.length],
  ).join("");
}

export function newId(): string {
  return randomText(12).toLowerCase();
}

/** A short code for customers to mention, such as MAPLE-7KD. */
export function newPromoCode(areaName: string): string {
  const area = areaName
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 5);
  return `${area || "SQ"}-${randomText(3)}`;
}
