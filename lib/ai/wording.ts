import { z } from "zod";
import type { BusinessEconomics, Channel } from "@/lib/engine";
import { formatCents } from "@/lib/format";
import type { Idea } from "@/lib/ideas/catalog";
import { CYCLE_LABEL } from "@/lib/labels";

/**
 * "Write the wording" for a planned test: a flyer, a message to customers or an
 * ad. The AI writes only words. Prices, the promo code and contact details are
 * added by the app, so the AI is never allowed a number, and it may not claim
 * anything about the business that the owner didn't say.
 */

export const wordingSchema = z.object({
  headline: z.string().trim().min(1).max(70),
  body: z.string().trim().min(1).max(320),
  callToAction: z.string().trim().min(1).max(80),
});
export type Wording = z.infer<typeof wordingSchema>;

export interface WordingFacts {
  channel: Channel;
  idea: Pick<Idea, "name" | "summary"> | null;
  serviceType: string;
  areaName: string;
  /** Something true the owner wants mentioned, in their words. */
  highlight: string;
}

const FORMAT: Record<Channel, string> = {
  flyer: "a printed flyer or door hanger, read in a few seconds",
  referral:
    "a short, friendly message the owner sends to one person they know, asking them to try the service or pass it on",
  digital_ad: "a short local online ad",
};

/**
 * Words that make a claim or an offer. Each is allowed only if the facts already
 * use it, so the owner's own "Licensed and insured" can be repeated.
 */
const CLAIM_WORDS = [
  "guarantee",
  "guaranteed",
  "best",
  "cheapest",
  "lowest",
  "number one",
  "licensed",
  "insured",
  "certified",
  "award",
  "eco",
  "eco-friendly",
  "organic",
  "non-toxic",
  "free",
  "discount",
  "deal",
  "save",
  "sale",
  "reviews",
  "rated",
  "years",
  "trusted",
  "expert",
];

export const WORDING_SYSTEM = [
  "You write marketing wording for a small neighborhood service business.",
  "Write only words. Never write a digit, a price, a percentage, a date, a phone number, an email or a web address: the app adds the price, promo code and contact details itself.",
  "Never claim anything about the business that isn't in the facts: no awards, licenses, insurance, guarantees, eco-friendly products, years in business, reviews or rankings.",
  "Never offer a discount, a free service or a deal unless the facts describe one.",
  `Don't use these words unless the facts use them: ${CLAIM_WORDS.join(", ")}.`,
  "Plain, warm, neighborly words. Short sentences. No exclamation marks, no hype, no emoji.",
  'Reply as JSON. "headline": 8 words at most. "body": 1 to 3 short sentences. "callToAction": 8 words at most, telling the reader what to do next.',
].join(" ");

export function wordingPrompt(facts: WordingFacts): string {
  return [
    "Facts:",
    `Service: ${facts.serviceType || "a neighborhood service"}.`,
    `Neighborhood: ${facts.areaName}.`,
    `What to write: ${FORMAT[facts.channel]}.`,
    facts.idea ? `Marketing idea: ${facts.idea.name}. ${facts.idea.summary}` : "",
    facts.highlight ? `The owner says this is true about them: "${facts.highlight}"` : "",
  ]
    .filter(Boolean)
    .join("\n");
}


const words = (text: string) => text.toLowerCase();
const hasWord = (text: string, word: string) =>
  new RegExp(`(^|[^a-z])${word.replace("-", "\\-")}([^a-z]|$)`).test(words(text));

/** Calmer punctuation than the AI tends to use. */
export function tidyWording(wording: Wording): Wording {
  const calm = (text: string) => text.replace(/!+/g, ".").replace(/\.{2,}/g, ".");
  return {
    headline: calm(wording.headline).replace(/\.$/, ""),
    body: calm(wording.body),
    callToAction: calm(wording.callToAction),
  };
}

/** Why the wording can't be shown, or null if it's fine. */
export function wordingProblem(wording: Wording, facts: WordingFacts): string | null {
  const text = [wording.headline, wording.body, wording.callToAction].join(" ");
  if (/\d/.test(text)) return "a number";
  if (/[$%#@]|https?:|www\.|\.com\b/i.test(text)) return "a price, percentage or address";
  const given = [facts.idea?.name, facts.idea?.summary, facts.highlight, facts.serviceType]
    .filter(Boolean)
    .join(" ");
  const claim = CLAIM_WORDS.find((word) => hasWord(text, word) && !hasWord(given, word));
  return claim ? `a claim ("${claim}")` : null;
}

/** The price line, from the prices saved with the plan. The AI never writes it. */
function priceLine({ oneTime, recurring }: BusinessEconomics): string | null {
  const parts = [
    recurring &&
      `${formatCents(recurring.revenuePerCycleCents)} ${CYCLE_LABEL[recurring.cycle].toLowerCase()}`,
    oneTime && `${formatCents(oneTime.revenueCents)} for one visit`,
  ].filter(Boolean);
  return parts.length > 0 ? `Price: ${parts.join(", or ")}.` : null;
}

/** Puts the AI's words together with what only the app may write. */
export function composeWording(
  wording: Wording,
  {
    channel,
    promoCode,
    economics,
    businessName,
  }: {
    channel: Channel;
    promoCode: string;
    economics: BusinessEconomics;
    businessName: string;
  },
): string {
  const code =
    channel === "referral"
      ? `Mention code ${promoCode} when you book.`
      : `Use code ${promoCode} when you book.`;
  return [
    wording.headline,
    "",
    wording.body,
    "",
    [priceLine(economics), code].filter(Boolean).join(" "),
    "",
    wording.callToAction,
    `${businessName || "Your business name"} · [your phone number or website]`,
  ].join("\n");
}
