import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  codeMatches,
  createPass,
  GATE_COOKIE,
  GATE_SECONDS,
  isGateRequest,
  passIsValid,
  previewGate,
} from "@/lib/security/preview-gate";
import { config, proxy } from "@/proxy";

const CODE = "made-up-code-for-tests";
const NOW = Date.parse("2026-12-13T12:00:00Z");

describe("settings", () => {
  it("is closed online unless there is a long enough code", () => {
    expect(previewGate(undefined, false).state).toBe("broken");
    expect(previewGate("   ", false).state).toBe("broken");
    expect(previewGate("short", false).state).toBe("broken");
    expect(previewGate(CODE, false)).toEqual({ state: "on", code: CODE });
  });

  it("is open on the founder's computer only when no code is set", () => {
    expect(previewGate("", true).state).toBe("off");
    expect(previewGate("short", true).state).toBe("broken");
    expect(previewGate(CODE, true).state).toBe("on");
  });
});

describe("code and pass", () => {
  it("accepts only the exact code", () => {
    expect(codeMatches(CODE, ` ${CODE}\n`)).toBe(true);
    for (const wrong of ["", CODE.slice(1), CODE.toUpperCase(), `${CODE}x`])
      expect(codeMatches(CODE, wrong)).toBe(false);
  });

  it("accepts its own pass until it runs out", () => {
    const pass = createPass(CODE, NOW);
    expect(passIsValid(CODE, pass, NOW)).toBe(true);
    expect(passIsValid(CODE, pass, NOW + GATE_SECONDS * 1000 - 1)).toBe(true);
    expect(passIsValid(CODE, pass, NOW + GATE_SECONDS * 1000)).toBe(false);
  });

  it("turns down made-up, changed and cancelled passes", () => {
    const [expires, signature] = createPass(CODE, NOW).split(".");
    const later = String(Number(expires) + 1);
    const wrong = [
      undefined,
      "",
      ".",
      expires,
      `${expires}.`,
      `${later}.${signature}`,
      `${expires}.${signature}.`,
      `${expires}.${signature}x`,
      `Infinity.${signature}`,
      createPass("a-different-made-up-code", NOW),
    ];
    for (const pass of wrong) expect(passIsValid(CODE, pass, NOW)).toBe(false);
  });

  it("opens only the page that asks for the code", () => {
    expect(isGateRequest("GET", "/preview-access")).toBe(true);
    expect(isGateRequest("POST", "/preview-access/enter")).toBe(true);
    // A page also accepts Server Actions, so posting to it stays closed.
    expect(isGateRequest("POST", "/preview-access")).toBe(false);
    expect(isGateRequest("GET", "/preview-access/enter")).toBe(false);
    expect(isGateRequest("GET", "/preview-access/other")).toBe(false);
  });
});

describe("every request", () => {
  afterEach(() => vi.unstubAllEnvs());

  const ask = (path: string, init: { method?: string; pass?: string } = {}) =>
    proxy(
      new NextRequest(`https://preview.example${path}`, {
        method: init.method,
        headers: init.pass ? { cookie: `${GATE_COOKIE}=${init.pass}` } : {},
      }),
    );

  const PATHS = [
    "/",
    "/demo",
    "/demo/trash-can-cleaning",
    "/map/irvine-zones.geojson",
    "/login",
    "/app",
    "/auth/callback",
    "/icon.svg",
    "/no-such-page",
    "/PREVIEW-ACCESS",
  ];

  it("is checked, apart from built files", () => {
    const pattern = new RegExp(`^${config.matcher[0]}$`);
    for (const path of PATHS) expect(pattern.test(path)).toBe(true);
    expect(pattern.test("/_next/image")).toBe(true);
    expect(pattern.test("/_next/static/chunks/app.js")).toBe(false);
  });

  it("is turned away without a pass", async () => {
    vi.stubEnv("PREVIEW_ACCESS_CODE", CODE);
    for (const path of PATHS) {
      for (const pass of [undefined, "9999999999999.made-up"]) {
        const page = await ask(path, { pass });
        expect(page.status).toBe(307);
        expect(page.headers.get("location")).toBe(
          "https://preview.example/preview-access",
        );
        expect(page.headers.get("cache-control")).toContain("no-store");
        for (const method of ["POST", "PUT", "DELETE"])
          expect((await ask(path, { method, pass })).status).toBe(401);
      }
    }
  });

  it("gets through with a pass", async () => {
    vi.stubEnv("PREVIEW_ACCESS_CODE", CODE);
    const response = await ask("/demo", { pass: createPass(CODE) });
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("is turned away when the site was set up without a code", async () => {
    vi.stubEnv("PREVIEW_ACCESS_CODE", "");
    vi.stubEnv("NODE_ENV", "production");
    vi.spyOn(console, "error").mockImplementation(() => {});
    for (const path of [...PATHS, "/preview-access"])
      expect((await ask(path)).status).toBe(503);
  });
});
