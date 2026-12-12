const wholeDollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const dollarsAndCents = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const plainNumber = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
});

export const UNKNOWN = "Unknown";

/** "$1,200", "$12.50" or "−$15". Cents show only when there are any. */
export function formatCents(cents: number | null): string {
  if (cents === null) return UNKNOWN;
  const formatter = cents % 100 === 0 ? wholeDollars : dollarsAndCents;
  return formatter.format(cents / 100).replace("-", "−");
}

export function formatNumber(value: number | null): string {
  return value === null ? UNKNOWN : plainNumber.format(value);
}

/** Formats a YYYY-MM-DD date without shifting it across time zones. */
export function formatDate(isoDate: string | null): string {
  if (!isoDate) return UNKNOWN;
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Today in the visitor's own time zone, as YYYY-MM-DD. */
export function todayIso(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${formatNumber(count)} ${count === 1 ? one : many}`;
}

/** Reads typed text as cents or a number. `undefined` means it isn't valid. */
export function parseNumber(
  text: string,
  kind: "money" | "whole" | "decimal",
): number | null | undefined {
  const cleaned = text.trim().replace(/^\$/, "").replaceAll(",", "");
  if (cleaned === "") return null;
  if (!/^\d*\.?\d*$/.test(cleaned) || cleaned === ".") return undefined;
  const value = Number(cleaned);
  if (value > 1_000_000) return undefined;
  if (kind === "money") return Math.round(value * 100);
  if (kind === "whole" && !Number.isInteger(value)) return undefined;
  return value;
}
