import { z } from "zod";
import type { BusinessLimits, Candidate, RankingResult } from "@/lib/engine";
import { formatCents, plural } from "@/lib/format";
import { CHANNEL_LABEL, exclusionText, periodText } from "@/lib/labels";

/**
 * "Explain this in plain words" for a comparison. The engine has already done
 * the math; the AI only rewords it. Every number the AI may use is collected
 * here, and text with any other number is thrown away.
 */

export const explanationSchema = z.object({
  summary: z.string().trim().min(1).max(500),
  points: z.array(z.string().trim().min(1).max(240)).min(1).max(4),
});
export type Explanation = z.infer<typeof explanationSchema>;

export const EXPLAIN_SYSTEM = [
  "You explain marketing test estimates to the owner of a small neighborhood service business, like a helpful friend who is good with numbers.",
  "Use only the facts you are given. Never invent, round, add up, subtract or change a number.",
  "Write every number with digits, exactly as it appears in the facts, or leave it out.",
  "Keep the recommendation exactly as stated. Never suggest a different test is best.",
  'Talk to the owner as "you".',
  "Don't describe odds or chances beyond the low, likely and high cases given.",
  'Reply as JSON. "summary": 2 or 3 sentences saying what to do and the main reason why.',
  '"points": 2 to 4 short sentences, each making a different point: how the choice compares with the others, the low case and the money lost if nobody signs up, and anything left out or worth watching.',
  'Don\'t list the tests one by one, and don\'t write labels like "Test 1:".',
  "Say once that these are estimates, not promises.",
  "Plain, friendly words. Short sentences. No jargon, no hype, no exclamation marks.",
].join(" ");

/** Numbers are compared as amounts, so "$1,200", "1200" and "−$1,200" all match. */
const key = (value: number) => Math.abs(value).toFixed(2);

export interface ExplainFacts {
  prompt: string;
  allowed: Set<string>;
}

export function explainFacts(
  result: RankingResult,
  limits: BusinessLimits,
  areaName: (candidate: Candidate) => string,
): ExplainFacts {
  const allowed = new Set<string>([key(30)]);
  const money = (cents: number | null) => {
    if (cents !== null) allowed.add(key(cents / 100));
    return formatCents(cents);
  };
  const count = (value: number | null) => {
    if (value !== null) allowed.add(key(value));
    return value === null ? "unknown" : String(value);
  };
  const title = (candidate: Candidate) =>
    `${CHANNEL_LABEL[candidate.channel]} in ${areaName(candidate)}`;
  const { decision, ranked, excluded } = result;
  const months = result.config.rankingHorizonMonths;
  allowed.add(key(months));

  const lines: string[] = [
    `All amounts are estimates for the first ${periodText(months)}, after costs.`,
  ];
  if (decision.kind === "test") {
    const best = ranked.find(({ candidate }) => candidate.id === decision.candidateId);
    if (best) lines.push(`Recommendation: run "${title(best.candidate)}".`);
  } else if (decision.kind === "no_test") {
    lines.push("Recommendation: none of these tests is expected to make money, so don't run one to earn money.");
    const evidence = ranked.find(({ candidate }) => candidate.id === decision.evidenceOptionId);
    if (evidence)
      lines.push(
        `If the owner wants to learn anyway, "${title(evidence.candidate)}" is the cheapest way. It is not expected to pay off.`,
      );
  }

  for (const { rank, candidate, evaluation } of ranked) {
    const { low, base, high } = evaluation.scenarios;
    count(rank);
    lines.push(
      [
        `Test ${rank}: "${title(candidate)}".`,
        `Total cost ${money(evaluation.totalCostCents)}.`,
        `Likely ${count(base.customers)} new customers (from ${count(low.customers)} to ${count(high.customers)}).`,
        `Likely result ${money(base.netCents)}; low case ${money(low.netCents)}; high case ${money(high.netCents)}.`,
        `If nobody signs up, the owner loses ${money(evaluation.zeroCustomerExposureCents)}.`,
        evaluation.breakEvenCustomers === null
          ? "It can't break even."
          : `It breaks even at ${plural(Number(count(evaluation.breakEvenCustomers)), "customer")}.`,
      ].join(" "),
    );
  }
  for (const { candidate, reasons, evaluation } of excluded) {
    if (evaluation) money(evaluation.worstCaseLossCents);
    lines.push(
      `Left out: "${title(candidate)}". ${reasons.map((reason) => exclusionText(reason, limits, evaluation)).join(" ")}`,
    );
  }

  // Reasons for leaving a test out can quote the owner's limits.
  for (const cents of [limits.budgetCents, limits.lossLimitCents]) money(cents);
  count(limits.capacityNewCustomers);

  return { prompt: `Facts:\n${lines.join("\n")}`, allowed };
}

/** False if the text uses any number it wasn't given, or a percentage. */
export function usesOnlyGivenNumbers(text: string, allowed: Set<string>): boolean {
  if (text.includes("%")) return false;
  const found = text.match(/\d[\d,]*(?:\.\d+)?/g) ?? [];
  return found.every((number) => allowed.has(key(Number(number.replace(/,/g, "")))));
}

export function explanationIsFaithful(
  { summary, points }: Explanation,
  allowed: Set<string>,
): boolean {
  return [summary, ...points].every((text) => usesOnlyGivenNumbers(text, allowed));
}
