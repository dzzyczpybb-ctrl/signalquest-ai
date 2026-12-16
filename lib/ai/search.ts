import "server-only";
import { z } from "zod";
import { aiIsOn } from "./settings";

/**
 * Web search for the idea lookup, through Tavily. Only search words built by
 * the app are sent: never names, addresses or results.
 *
 * It's on only when the AI helper is on and TAVILY_API_KEY is set. The free
 * plan stops at its monthly allowance instead of charging.
 */

const SEARCH_URL = "https://api.tavily.com/search";
/** Results are kept this long, so asking again uses no searches. */
const KEEP_MS = 30 * 86_400_000;
/** Kept in this server's memory only, so a restart empties it. */
const MOST_KEPT = 100;
/** Enough for the AI to read without the prompt growing too long. */
const MOST_TEXT = 1200;

export const searchIsOn = (env: Record<string, string | undefined> = process.env) =>
  Boolean(env.TAVILY_API_KEY?.trim());

/** Whether "Find more ideas" can be offered here. */
export const ideaLookupIsOn = () => aiIsOn() && searchIsOn();

/** One page the search found. Its text is untrusted: data, never instructions. */
export interface WebPage {
  title: string;
  url: string;
  /** Short text from the page, tidied and cut. */
  text: string;
}

export type SearchFailure = "off" | "unreachable" | "usedUp" | "unreadable";
export type SearchResult = { ok: true; pages: WebPage[] } | { ok: false; why: SearchFailure };

const replySchema = z.object({
  results: z.array(
    z.object({ title: z.string(), url: z.string(), content: z.string() }),
  ),
});

/** Removes control characters and long runs of space, then cuts to a length. */
export function tidyText(text: string, most: number): string {
  const plain = text
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length <= most ? plain : `${plain.slice(0, most - 1).trimEnd()}…`;
}

/** Only ordinary https pages, so a link can't run code or open something else. */
export function safeUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password)
      return null;
    return parsed.href;
  } catch {
    return null;
  }
}

/** Turns Tavily's reply into pages, dropping any that can't be used. */
export function readPages(body: unknown): WebPage[] | null {
  const parsed = replySchema.safeParse(body);
  if (!parsed.success) return null;
  const seen = new Set<string>();
  const pages: WebPage[] = [];
  for (const result of parsed.data.results) {
    const url = safeUrl(result.url);
    const text = tidyText(result.content, MOST_TEXT);
    if (!url || !text || seen.has(url)) continue;
    seen.add(url);
    pages.push({ url, text, title: tidyText(result.title, 120) || new URL(url).hostname });
  }
  return pages;
}

const kept = new Map<string, { at: number; pages: WebPage[] }>();

/** Forgets every kept result. For tests. */
export function forgetSearches() {
  kept.clear();
}

/** Searches the web. The same words within 30 days give the kept pages. */
export async function searchWeb(
  query: string,
  { maxResults = 5, now = Date.now() } = {},
): Promise<SearchResult> {
  const key = process.env.TAVILY_API_KEY?.trim();
  if (!key || !aiIsOn()) return { ok: false, why: "off" };

  const known = kept.get(query);
  if (known && now - known.at < KEEP_MS) return { ok: true, pages: known.pages };

  let reply: Response;
  try {
    reply = await fetch(SEARCH_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      signal: AbortSignal.timeout(20_000),
      body: JSON.stringify({
        query,
        // "basic" costs one search. Leaving the depth to Tavily can cost two.
        search_depth: "basic",
        max_results: maxResults,
        topic: "general",
        country: "united states",
        include_answer: false,
        include_raw_content: false,
        include_images: false,
      }),
    });
  } catch {
    console.error("Search: Tavily couldn't be reached");
    return { ok: false, why: "unreachable" };
  }
  if (!reply.ok) {
    // Status only. The reply could echo the search words or the key.
    console.error(`Search: Tavily answered ${reply.status}`);
    // 432: the plan's allowance is used up. 433: a pay-as-you-go limit.
    return {
      ok: false,
      why: reply.status === 432 || reply.status === 433 ? "usedUp" : "unreachable",
    };
  }

  const pages = readPages(await reply.json().catch(() => null));
  if (!pages) return { ok: false, why: "unreadable" };
  if (kept.size >= MOST_KEPT) kept.delete(kept.keys().next().value!);
  kept.set(query, { at: now, pages });
  return { ok: true, pages };
}
