import type { LearningResult } from "@/lib/engine";
import { formatNumber, plural } from "@/lib/format";

/**
 * Two things a suggestion from past results needs to say (mentor review,
 * 2026-12-16): the likely number is the average, with the middle outcome
 * beside it, and past tests unlike this one make the range wider.
 */
export function LearningNote({ learning }: { learning: LearningResult }) {
  const { suggestion, middleCustomers, unlike, used } = learning;
  if (!suggestion) return null;
  const showMiddle =
    middleCustomers !== null && middleCustomers !== suggestion.base;
  if (!showMiddle && unlike.length === 0) return null;
  return (
    <p className="mt-1 text-sm text-muted">
      {showMiddle &&
        `Likely is the average over many tests, ${formatNumber(suggestion.base)}. Half the time you'd get ${plural(middleCustomers, "customer")} or fewer. `}
      {unlike.length > 0 &&
        `${unlike.length === used.length ? (used.length === 1 ? "It" : "They all") : `${unlike.length} of them`} ran in another area or season, or at a very different size, so the range is wider.`}
    </p>
  );
}
