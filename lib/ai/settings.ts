/**
 * Which AI writes text, if any. Text only: the AI never sets a number or a rank.
 *
 * - "ollama": a model running on this computer through Ollama. Nothing leaves it.
 * - "off": the helper is hidden. Everything else works the same.
 *
 * It's on by default only with `npm run dev`. Anywhere else it stays off until
 * AI_PROVIDER is set, so an online copy never tries to reach this computer.
 */
export type AiSettings =
  | { provider: "off" }
  | { provider: "ollama"; address: string; model: string };

export const DEFAULT_MODEL = "granite4.1:8b";

export function aiSettings(
  env: Record<string, string | undefined> = process.env,
): AiSettings {
  const chosen =
    env.AI_PROVIDER?.trim() ||
    (env.NODE_ENV === "development" ? "ollama" : "off");
  if (chosen !== "ollama") return { provider: "off" };
  return {
    provider: "ollama",
    address: env.OLLAMA_URL?.trim() || "http://127.0.0.1:11434",
    model: env.AI_MODEL?.trim() || DEFAULT_MODEL,
  };
}

export const aiIsOn = () => aiSettings().provider !== "off";
