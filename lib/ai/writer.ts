import "server-only";
import { toJSONSchema, type z } from "zod";
import { aiSettings } from "./settings";

export type WriteFailure = "off" | "unreachable" | "timeout" | "unreadable";
export type WriteResult<T> = { ok: true; value: T } | { ok: false; why: WriteFailure };

export interface WriteTask<T> {
  system: string;
  prompt: string;
  /** The reply's shape. Ollama is held to it, and it is checked again here. */
  schema: z.ZodType<T>;
  /** Slow computers need longer. One minute by default. */
  timeoutMs?: number;
  /** 0 gives the same words for the same facts. A little more varies them. */
  temperature?: number;
}

/**
 * Asks the chosen AI for text in a fixed shape. Swapping providers means adding
 * a case here; callers don't change.
 */
export async function writeWithAi<T>(task: WriteTask<T>): Promise<WriteResult<T>> {
  const settings = aiSettings();
  if (settings.provider === "off") return { ok: false, why: "off" };
  return askOllama(settings, task);
}

/**
 * Ollama cuts text off at a length limit, mid-word, so it gets the shape
 * without limits. The limits are still checked once the reply comes back.
 */
function withoutLengths(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(withoutLengths);
  if (typeof schema !== "object" || schema === null) return schema;
  return Object.fromEntries(
    Object.entries(schema)
      .filter(([key]) => !["maxLength", "minLength", "maxItems"].includes(key))
      .map(([key, value]) => [key, withoutLengths(value)]),
  );
}

async function askOllama<T>(
  { address, model }: { address: string; model: string },
  { system, prompt, schema, timeoutMs = 60_000, temperature = 0 }: WriteTask<T>,
): Promise<WriteResult<T>> {
  let reply: Response;
  try {
    reply = await fetch(`${address}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        model,
        stream: false,
        format: withoutLengths(toJSONSchema(schema)),
        options: { temperature },
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt },
        ],
      }),
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    if (!timedOut) console.error("AI: Ollama couldn't be reached");
    return { ok: false, why: timedOut ? "timeout" : "unreachable" };
  }
  if (!reply.ok) {
    console.error(`AI: Ollama answered ${reply.status}`);
    return { ok: false, why: "unreachable" };
  }

  const body: unknown = await reply.json().catch(() => null);
  const content =
    typeof body === "object" && body !== null && "message" in body
      ? (body as { message?: { content?: unknown } }).message?.content
      : undefined;
  if (typeof content !== "string") return { ok: false, why: "unreadable" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return { ok: false, why: "unreadable" };
  }
  const checked = schema.safeParse(parsed);
  return checked.success
    ? { ok: true, value: checked.data }
    : { ok: false, why: "unreadable" };
}
