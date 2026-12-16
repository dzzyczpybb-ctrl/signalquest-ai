// Checks the web search key in .env.local without ever printing it.
// Run with: npm run check:search      Add -- --live to try one search (uses 1 of
// the month's free searches).

const key = process.env.TAVILY_API_KEY?.trim() ?? "";

if (!key) {
  console.log("FIX  TAVILY_API_KEY is missing from .env.local");
  process.exit(1);
}
if (!key.startsWith("tvly-")) {
  console.log("FIX  TAVILY_API_KEY should start with tvly-");
  process.exit(1);
}
console.log("OK   TAVILY_API_KEY is set and looks right");

if (process.argv.includes("--live")) {
  try {
    const reply = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ query: "small business marketing ideas", search_depth: "basic", max_results: 1 }),
      signal: AbortSignal.timeout(20_000),
    });
    const body = reply.ok ? await reply.json() : null;
    const found = Array.isArray(body?.results) ? body.results.length : 0;
    console.log(
      reply.ok
        ? `OK   Tavily answered with ${found} result`
        : `FIX  Tavily answered ${reply.status}${reply.status === 401 ? " (the key wasn't accepted)" : ""}`,
    );
    if (!reply.ok) process.exit(1);
  } catch {
    console.log("FIX  Tavily couldn't be reached");
    process.exit(1);
  }
}
