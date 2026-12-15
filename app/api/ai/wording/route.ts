import type { NextRequest } from "next/server";
import { z } from "zod";
import { acceptAiRequest, aiReply as reply, type AiReply } from "@/lib/ai/request";
import {
  tidyWording,
  WORDING_SYSTEM,
  wordingProblem,
  wordingPrompt,
  wordingSchema,
  type Wording,
} from "@/lib/ai/wording";
import { writeWithAi } from "@/lib/ai/writer";
import { channelSchema } from "@/lib/workspace/types";
import { findIdea } from "@/lib/ideas/catalog";

/**
 * Writes wording for a planned test. The idea's description comes from the
 * app's own list, not from the browser. Nothing here is saved.
 */

const requestSchema = z.object({
  channel: channelSchema,
  ideaId: z.string().max(40).nullable(),
  serviceType: z.string().trim().max(80),
  areaName: z.string().trim().min(1).max(80),
  highlight: z.string().trim().max(150),
  /** Asking again gives different words. */
  again: z.boolean(),
});

export type WordingReply = AiReply<{ wording: Wording }>;

export async function POST(request: NextRequest) {
  const accepted = await acceptAiRequest(request, requestSchema, "ai-wording");
  if (!accepted.ok) return accepted.reply;
  const { channel, ideaId, serviceType, areaName, highlight, again } = accepted.input;
  const idea = findIdea(ideaId);
  const facts = {
    channel,
    idea: idea && idea.channel === channel ? idea : null,
    serviceType,
    areaName,
    highlight,
  };

  // Each new try is told what was wrong with the last one.
  let note = "";
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const written = await writeWithAi({
      system: WORDING_SYSTEM,
      prompt: wordingPrompt(facts) + note,
      schema: wordingSchema,
      temperature: again || attempt > 0 ? 0.8 : 0.3,
    });
    if (!written.ok) {
      if (written.why === "off") return reply({ status: "off" });
      if (written.why !== "unreadable") return reply({ status: "failed" });
      continue;
    }
    const problem = wordingProblem(written.value, facts);
    if (!problem) return reply({ status: "ok", wording: tidyWording(written.value) });
    console.error(`AI: wording was turned down for ${problem}`);
    note = `\nYour last draft was turned down because it used ${problem}. Write it again without that.`;
  }
  return reply({ status: "failed" });
}
