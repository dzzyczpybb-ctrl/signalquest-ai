import { describe, expect, it } from "vitest";
import { createDemoScans } from "@/lib/demo/scans";
import {
  SAMPLE_PATH,
  countPath,
  isScanRequest,
  localDay,
  priceLines,
  scanPath,
  totalScans,
} from "@/lib/scans/shared";
import { isGateRequest } from "@/lib/security/preview-gate";

const TOKEN = "Ab3_-Ab3_-Ab3_-Ab3_-Ab";

describe("which scan addresses skip the access code", () => {
  it("opens a code's page and its count, and nothing else", () => {
    expect(TOKEN).toHaveLength(22);
    expect(isScanRequest("GET", scanPath(TOKEN))).toBe(true);
    expect(isScanRequest("HEAD", scanPath(TOKEN))).toBe(true);
    expect(isScanRequest("POST", countPath(TOKEN))).toBe(true);
    expect(isScanRequest("GET", SAMPLE_PATH)).toBe(true);
    expect(isGateRequest("GET", scanPath(TOKEN))).toBe(true);
  });

  it.each([
    ["POST", scanPath(TOKEN)],
    ["GET", countPath(TOKEN)],
    ["DELETE", countPath(TOKEN)],
    ["POST", `${SAMPLE_PATH}/scan`],
    ["GET", "/c/too-short"],
    ["GET", `/c/${TOKEN}x`],
    ["GET", `/c/${TOKEN.slice(1)}`],
    ["GET", `/c/${TOKEN}/scan/more`],
    ["GET", `/c/${TOKEN}/`],
    ["GET", "/c/"],
    ["GET", "/c"],
    ["GET", "/app"],
    ["GET", `/app/c/${TOKEN}`],
    ["GET", `//c/${TOKEN}`],
    ["GET", "/c/..%2Fapp%2Fsettings%2Fxx"],
  ])("keeps %s %s closed", (method, path) => {
    expect(isScanRequest(method, path)).toBe(false);
    expect(isGateRequest(method, path)).toBe(false);
  });
});

describe("what a flyer says", () => {
  it("states the owner's own prices", () => {
    expect(priceLines({ oneTimeCents: 7000, recurringCents: null, cycle: null })).toEqual([
      "One visit: $70",
    ]);
    expect(priceLines({ oneTimeCents: null, recurringCents: 2500, cycle: "monthly" })).toEqual([
      "Regular service: $25 a month",
    ]);
    expect(priceLines({ oneTimeCents: null, recurringCents: null, cycle: null })).toEqual([]);
  });

  it("adds up a test's scans", () => {
    expect(totalScans([])).toBe(0);
    expect(totalScans([{ day: "2026-12-16", scans: 3 }, { day: "2026-12-17", scans: 4 }])).toBe(7);
  });

  it("uses the scanner's own date", () => {
    expect(localDay(new Date(2026, 11, 17, 23, 30))).toBe("2026-12-17");
    expect(localDay(new Date(2026, 11, 18, 0, 5))).toBe("2026-12-18");
  });
});

class MemoryStorage {
  private items = new Map<string, string>();
  getItem = (key: string) => this.items.get(key) ?? null;
  setItem = (key: string, value: string) => void this.items.set(key, value);
  removeItem = (key: string) => void this.items.delete(key);
}

describe("scan codes in a demo", () => {
  const origin = "https://example.test";

  it("makes a code only when asked, and opens the made-up sample page", async () => {
    const scans = createDemoScans("trash", new MemoryStorage() as unknown as Storage, origin);
    expect(scans.isSimulated).toBe(true);
    expect(await scans.load("test-1", false)).toBeNull();
    expect(await scans.load("test-1", true)).toEqual({
      url: `${origin}${SAMPLE_PATH}`,
      contact: "",
      days: [],
    });
  });

  it("counts only the made-up scans the visitor adds, and keeps them", async () => {
    const storage = new MemoryStorage() as unknown as Storage;
    const scans = createDemoScans("trash", storage, origin);
    await scans.load("test-1", true);
    await scans.simulate!("test-1");
    const link = await scans.simulate!("test-1");
    expect(link!.days).toHaveLength(1);
    expect(totalScans(link!.days)).toBe(2);
    expect(await scans.saveContact("test-1", "  Call 555-0100  ")).toBe(true);
    expect(await scans.saveContact("test-1", "x".repeat(121))).toBe(false);

    const again = createDemoScans("trash", storage, origin);
    expect(await again.load("test-1", false)).toMatchObject({ contact: "Call 555-0100" });
    expect(await createDemoScans("lawn", storage, origin).load("test-1", false)).toBeNull();
  });

  it("forgets everything when the demo is reset", async () => {
    const storage = new MemoryStorage() as unknown as Storage;
    const scans = createDemoScans("trash", storage, origin);
    await scans.simulate!("test-1");
    scans.clear();
    expect(await scans.load("test-1", false)).toBeNull();
    expect(await createDemoScans("trash", storage, origin).load("test-1", false)).toBeNull();
  });

  it("starts over if the saved data was tampered with", async () => {
    const storage = new MemoryStorage();
    storage.setItem("signalquest-demo-scans:trash", '{"test-1":{"contact":5}}');
    const scans = createDemoScans("trash", storage as unknown as Storage, origin);
    expect(await scans.load("test-1", false)).toBeNull();
  });
});
