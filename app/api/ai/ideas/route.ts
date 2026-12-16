import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  IDEA_SYSTEM,
  foundIdeasSchema,
  ideaPrompt,
  ideaSearches,
  keepFoundIdeas,
  type FoundIdea,
} from "@/lib/ai/idea-lookup";
import { acceptAiRequest, aiReply, type AiReply } from "@/lib/ai/request";
import { ideaLookupIsOn, searchWeb, type WebPage } from "@/lib/ai/search";
import { writeWithAi } from "@/lib/ai/writer";

/**
 * Finds marketing ideas on the web for the owner's kind of business. Nothing
 * here is saved, and the AI sets no numbers.
 */

const requestSchema = z.object({
  serviceType: z.string().trim().max(80),
  /** Asking again reads the same pages for different ideas. */
  again: z.boolean(),
});

export type IdeasReply =
  | AiReply<{ ideas: FoundIdea[] }>
  /** The month's free searches are used up. */
  | { status: "usedUp" };

const reply = (body: IdeasReply, status = 200) =>
  aiReply(body as AiReply<{ ideas: FoundIdea[] }>, status);

export async function POST(request: NextRequest) {
  if (!ideaLookupIsOn()) return reply({ status: "off" });
  const accepted = await acceptAiRequest(request, requestSchema, "ai-ideas");
  if (!accepted.ok) return accepted.reply;
  const { serviceType, again } = accepted.input;

  const pages: WebPage[] = [];
  for (const query of ideaSearches(serviceType)) {
    const found = await searchWeb(query);
    if (!found.ok) {
      if (found.why === "usedUp") return reply({ status: "usedUp" });
      if (found.why === "off") return reply({ status: "off" });
      return reply({ status: "failed" });
    }
    for (const page of found.pages)
      if (!pages.some(({ url }) => url === page.url)) pages.push(page);
  }
  if (pages.length === 0) return reply({ status: "ok", ideas: [] });

  // A second try if every idea from the first was turned down.
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const written = await writeWithAi({
      system: IDEA_SYSTEM,
      prompt: ideaPrompt(serviceType, pages),
      schema: foundIdeasSchema,
      timeoutMs: 90_000,
      temperature: again || attempt > 0 ? 0.7 : 0.2,
    });
    if (!written.ok) {
      if (written.why === "off") return reply({ status: "off" });
      if (written.why !== "unreadable") return reply({ status: "failed" });
      continue;
    }
    const ideas = keepFoundIdeas(written.value, pages);
    if (ideas.length > 0 || written.value.ideas.length === 0)
      return reply({ status: "ok", ideas });
  }
  return reply({ status: "failed" });
}
