import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

// The real module refuses to load outside the server.
vi.mock("server-only", () => ({}));
const { writeWithAi } = await import("@/lib/ai/writer");

const task = {
  system: "Be brief.",
  prompt: "Say hi.",
  schema: z.object({ text: z.string().max(20) }),
};
const answer = (content: unknown, status = 200) =>
  vi.fn(async () =>
    new Response(JSON.stringify({ message: { content } }), { status }),
  );

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("asking the AI", () => {
  it("returns checked text in the shape asked for", async () => {
    vi.stubEnv("AI_PROVIDER", "ollama");
    const fetch = answer(JSON.stringify({ text: "Hi" }));
    vi.stubGlobal("fetch", fetch);
    expect(await writeWithAi(task)).toEqual({ ok: true, value: { text: "Hi" } });
    const sent = JSON.parse((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(sent).toMatchObject({ model: "granite4.1:8b", stream: false, options: { temperature: 0 } });
    expect(sent.format.properties.text.type).toBe("string");
    // Ollama would cut text off at a limit, so the limit is checked here instead.
    expect(sent.format.properties.text.maxLength).toBeUndefined();
  });

  it("turns down a reply that's too long, in the wrong shape, or not JSON", async () => {
    vi.stubEnv("AI_PROVIDER", "ollama");
    vi.stubGlobal("fetch", answer(JSON.stringify({ text: "x".repeat(21) })));
    expect(await writeWithAi(task)).toEqual({ ok: false, why: "unreadable" });
  });

  it("turns down a reply in the wrong shape, or not JSON", async () => {
    vi.stubEnv("AI_PROVIDER", "ollama");
    vi.stubGlobal("fetch", answer(JSON.stringify({ words: "Hi" })));
    expect(await writeWithAi(task)).toEqual({ ok: false, why: "unreadable" });
    vi.stubGlobal("fetch", answer("Hi there"));
    expect(await writeWithAi(task)).toEqual({ ok: false, why: "unreadable" });
  });

  it("says so when Ollama isn't running", async () => {
    vi.stubEnv("AI_PROVIDER", "ollama");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("fetch failed"); }));
    expect(await writeWithAi(task)).toEqual({ ok: false, why: "unreachable" });
    vi.stubGlobal("fetch", answer("", 500));
    expect(await writeWithAi(task)).toEqual({ ok: false, why: "unreachable" });
  });

  it("asks nothing when the helper is off", async () => {
    vi.stubEnv("AI_PROVIDER", "off");
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(await writeWithAi(task)).toEqual({ ok: false, why: "off" });
    expect(fetch).not.toHaveBeenCalled();
  });
});
