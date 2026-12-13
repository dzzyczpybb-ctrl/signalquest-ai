import { describe, expect, it } from "vitest";
import { findSiteUrl } from "@/lib/site";

describe("the app's own address", () => {
  it("is secure on Vercel without any setup", () => {
    const env = { VERCEL_PROJECT_PRODUCTION_URL: "example.vercel.app" };
    expect(findSiteUrl(env)).toBe("https://example.vercel.app");
    expect(findSiteUrl({ ...env, SITE_URL: "https://example.com" })).toBe(
      "https://example.com",
    );
  });

  it("is this computer otherwise", () => {
    expect(findSiteUrl({ SITE_URL: "" })).toBe("http://localhost:3000");
  });
});
