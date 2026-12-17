import { get } from "node:http";
import { expect, test } from "./fixtures";
import { ADDRESS, CODE } from "./settings";

const PATHS = [
  "/",
  "/demo",
  "/demo/trash-can-cleaning",
  "/demo/trash-can-cleaning/neighborhoods",
  "/demo/lawn-care/lab",
  "/app",
  "/app/settings",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/account-deleted",
  "/auth/callback?code=made-up",
  "/map/irvine-zones.geojson",
  "/map/streets/irvine-ca-woodbridge.geojson",
  "/map/LICENSE.txt",
  "/icon.svg",
  "/_next/image?url=%2Ficon.svg&w=64&q=75",
  "/no-such-page",
  "/c",
  "/c/too-short",
  "/c/AAAAAAAAAAAAAAAAAAAAAA/scan",
  "/c/AAAAAAAAAAAAAAAAAAAAAA/more",
  "/c/sample/scan",
];

/** Addresses that try to look like a built file. Browsers tidy these up. */
const DISGUISED = [
  "/c/",
  "/c/sample/../../app",
  "//demo/trash-can-cleaning/neighborhoods",
  "/_next/static/../../demo/trash-can-cleaning/neighborhoods",
  "/_next/static/%2e%2e/%2e%2e/map/irvine-zones.geojson",
  "/_next/static/..%2f..%2fmap/irvine-zones.geojson",
  "/_next/static/..%5c..%5cmap/irvine-zones.geojson",
  "/%5fnext/static/../../map/irvine-zones.geojson",
  "/_next/static//../../map/irvine-zones.geojson",
  "/_next/static/?/../../demo",
];

const rawGet = (path: string) =>
  new Promise<{ status: number; body: string }>((resolve, reject) => {
    const { hostname, port } = new URL(ADDRESS);
    get({ hostname, port, path }, (response) => {
      let body = "";
      response.on("data", (chunk) => (body += chunk));
      response.on("end", () => resolve({ status: response.statusCode!, body }));
    }).on("error", reject);
  });

test("stays closed without the code", async ({ request }) => {
  for (const path of PATHS) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(307);
    const { location } = response.headers();
    expect(new URL(location, ADDRESS).pathname).toBe("/preview-access");
    expect(await response.text()).not.toContain("Woodbridge");
  }
  for (const path of DISGUISED) {
    const { status, body } = await rawGet(path);
    expect([307, 308, 400, 404], path).toContain(status);
    expect(body, path).not.toContain("Woodbridge");
  }
});

test("opens only flyer scan pages without the code", async ({ request }) => {
  const sample = await request.get("/c/sample", { maxRedirects: 0 });
  expect(sample.status()).toBe(200);
  expect(await sample.text()).toContain("Sample page");

  const unknown = await request.get("/c/AAAAAAAAAAAAAAAAAAAAAA", { maxRedirects: 0 });
  expect(await unknown.text()).toContain("find that page");
  expect(unknown.headers()["x-robots-tag"]).toContain("noindex");

  // Counting answers the same whether or not the code exists.
  const count = await request.post("/c/AAAAAAAAAAAAAAAAAAAAAA/scan", {
    data: { day: new Date().toISOString().slice(0, 10) },
    maxRedirects: 0,
  });
  expect(count.status()).toBe(204);
  const fromElsewhere = await request.post("/c/AAAAAAAAAAAAAAAAAAAAAA/scan", {
    data: { day: "2026-01-01" },
    headers: { origin: "https://example.com" },
    maxRedirects: 0,
  });
  expect(fromElsewhere.status()).toBe(403);
});

test("can't be tricked into opening", async ({ request }) => {
  const tricks: Record<string, string>[] = [
    { cookie: "signalquest-preview=9999999999999.made-up" },
    { cookie: "signalquest-preview=" },
    { "x-middleware-subrequest": "proxy:proxy:proxy:proxy:proxy" },
    { "x-middleware-next": "1" },
    { "x-forwarded-host": "example.com" },
    { "x-invoke-path": "/preview-access" },
    { "x-matched-path": "/preview-access" },
    { "x-original-url": "/preview-access", "x-rewrite-url": "/preview-access" },
    { "next-router-prefetch": "1", purpose: "prefetch" },
    { rsc: "1" },
  ];
  for (const headers of tricks) {
    const response = await request.get("/demo/trash-can-cleaning/neighborhoods", {
      headers,
      maxRedirects: 0,
    });
    expect(response.status(), JSON.stringify(headers)).toBe(307);
  }
});

test("won't run the app's actions without the code", async ({ browser, baseURL }) => {
  // Find the real sign-in action as someone who has the code.
  const context = await browser.newContext({ baseURL });
  await context.request.post("/preview-access/enter", { form: { code: CODE } });
  const page = await context.newPage();
  await page.goto("/login");
  await page.getByLabel("Email").fill("nobody@example.com");
  await page.getByLabel("Password").fill("not-a-real-password");
  const sent = page.waitForRequest((r) => Boolean(r.headers()["next-action"]));
  await page.getByRole("button", { name: "Sign in" }).click();
  const action = await sent;
  const replay = {
    headers: {
      "next-action": action.headers()["next-action"],
      "content-type": action.headers()["content-type"],
      origin: baseURL!,
    },
    data: action.postDataBuffer()!,
    maxRedirects: 0,
  };
  await context.close();

  // Then replay it as someone who doesn't.
  const outsider = await browser.newContext({ baseURL });
  for (const path of ["/login", "/preview-access", "/", "/demo"])
    expect((await outsider.request.post(path, replay)).status()).toBe(401);
  const entered = await outsider.request.post("/preview-access/enter", replay);
  expect(entered.headers()["x-action-redirect"]).toBeUndefined();
  expect(await outsider.cookies()).toEqual([]);
  await outsider.close();
});

test("opens with the right code", async ({ page, context }) => {
  await page.goto("/demo");
  await expect(page).toHaveURL(/\/preview-access$/);
  await page.getByLabel("Access code").fill("not the right code");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("That code isn't right.")).toBeVisible();

  await page.getByLabel("Access code").fill(CODE);
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/:3100\/$/);
  const [pass] = await context.cookies();
  expect(pass).toMatchObject({ httpOnly: true, sameSite: "Lax", path: "/" });
  expect(pass.value).not.toContain(CODE);
});

test("a made-up message in the address can't break the code page", async ({ page }) => {
  for (const problem of ["__proto__", "constructor", "toString", "nonsense"]) {
    await page.goto(`/preview-access?problem=${problem}`);
    await expect(page.getByLabel("Access code")).toBeVisible();
    await expect(page.getByText("That code isn't right.")).toHaveCount(0);
  }
});

test("stops guessing after ten tries, even with the right code", async ({ request }) => {
  const guess = async (code: string) =>
    (
      await request.post("/preview-access/enter", {
        form: { code },
        maxRedirects: 0,
      })
    ).headers().location;
  for (let n = 0; n < 10; n++)
    expect(await guess(`guess-${n}`)).toContain("problem=code");
  expect(await guess(CODE)).toContain("problem=limit");
});

test("sends the browser protections with everything", async ({ inside }) => {
  for (const path of ["/", "/demo/lawn-care", "/login", "/map/us-states.geojson"]) {
    const headers = (await inside.request.get(path)).headers();
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(headers["content-security-policy"]).not.toContain("unsafe-eval");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["x-robots-tag"]).toContain("noindex");
    expect(headers["x-powered-by"]).toBeUndefined();
  }
});
