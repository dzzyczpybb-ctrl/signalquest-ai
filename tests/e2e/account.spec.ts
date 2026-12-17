import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import type { Page } from "@playwright/test";
import { expect, expectUsable, runOneTest, test as base } from "./fixtures";

// Each test gets its own made-up account in the development database, which is
// deleted afterwards.
const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!,
  { auth: { persistSession: false } },
).auth.admin;

const test = base.extend<{ owner: { email: string; password: string } }>({
  owner: async ({}, provide) => {
    const owner = {
      email: `e2e-${randomBytes(6).toString("hex")}@example.com`,
      password: randomBytes(12).toString("hex"),
    };
    const { data, error } = await admin.createUser({ ...owner, email_confirm: true });
    if (error) throw error;
    await provide(owner);
    const gone = await admin.deleteUser(data.user.id);
    if (gone.error && gone.error.code !== "user_not_found") throw gone.error;
  },
});

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** Waits until the app would let an owner leave without a warning. */
const saved = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(() =>
        window.dispatchEvent(new Event("beforeunload", { cancelable: true })),
      ),
    )
    .toBe(true);

const field = (page: Page, name: string) => page.getByLabel(name, { exact: true });

test("a new owner can do the whole loop, then delete everything", async ({
  inside: page,
  owner,
}) => {
  test.setTimeout(180_000);
  await signIn(page, owner.email, owner.password);
  await page.getByLabel("Business name").fill("Made-up Bin Cleaning");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/app\/settings$/);

  // The session can't be read by scripts on the page.
  expect(await page.evaluate(() => document.cookie)).toBe("");

  await page.getByLabel("I do one-time jobs").check();
  await field(page, "Price for one job").fill("50");
  await field(page, "Direct cost for one job").fill("15");
  await field(page, "Marketing budget").fill("120");
  await field(page, "New customers you can take on").fill("10");
  await page.getByRole("button", { name: /^Save/ }).first().click();

  await saved(page);

  await page.goto("/app/neighborhoods");
  await page.getByRole("checkbox", { name: "Woodbridge", exact: true }).check();
  await expect(page.getByText("1 of 35")).toBeVisible();
  await expect(page.getByText("Loading the map")).toBeHidden();
  await page.getByRole("button", { name: "See the streets in Woodbridge" }).click();
  await page.getByLabel("Find a street").fill("f");
  const streets = page.getByRole("group", { name: "Streets in Woodbridge" }).getByRole("checkbox");
  for (const index of [0, 1, 2]) await streets.nth(index).check();
  await streets.nth(1).uncheck();
  await expect(page.getByText("2 of 314")).toBeVisible();
  await saved(page);
  await page.reload();
  await expect(page.getByText("1 of 35")).toBeVisible();
  await expect(page.getByText("2 of 314 streets")).toBeVisible();

  await page.goto("/app/lab");
  await page.getByRole("button", { name: "Add a test" }).click();
  await field(page, "Marketing spend").fill("40");
  await field(page, "One-off extra costs").fill("10");
  await page.getByLabel(/you plan to/).fill("20");
  await field(page, "Low").fill("1");
  await field(page, "Likely").fill("3");
  await field(page, "High").fill("5");
  await expectUsable(page);
  await saved(page);
  await runOneTest(page, "/app");
  await saved(page);
  await page.goto("/app/history");
  await expect(page.getByText("$55").first()).toBeVisible();

  // The step-by-step setup and quick logging, saved to the account.
  await page.getByRole("link", { name: "Start a test" }).first().click();
  await expect(page).toHaveURL(/\/app\/start$/);
  await page.getByRole("button", { name: "Plan it for me" }).click();
  await expect(page.getByText("We filled this in for you")).toBeVisible();
  await page.getByRole("button", { name: /^Save this plan/ }).click();
  const anyway = page.getByRole("dialog").getByRole("button", { name: "Save it anyway" });
  if (await anyway.isVisible()) await anyway.click();
  await expect(page.getByRole("heading", { name: "How to run it" })).toBeVisible();
  await saved(page);
  await page.reload();
  await page.getByRole("button", { name: "Start test", exact: true }).click();
  await saved(page);
  await page.getByRole("link", { name: "Log results" }).last().click();
  for (let tap = 0; tap < 2; tap++)
    await page.getByRole("button", { name: "One more: New customers", exact: true }).click();
  await page.getByRole("button", { name: /^Save today/ }).click();
  await expect(page.getByText(/^So far: 2 new customers/)).toBeVisible();
  await saved(page);
  await page.reload();
  await expect(page.getByText(/^So far: 2 new customers/)).toBeVisible();
  await expect(page.getByText("Your daily logs add up to 2.")).toBeVisible();
  await page.getByText("They gave the promo code").click();
  await page.getByText("No, it's over").click();
  await expectUsable(page);
  await page.getByRole("button", { name: "Finish test" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Finish test" }).click();
  await expect(page.getByRole("heading", { name: /^You (made|got back|'re down)/ })).toBeVisible();
  await saved(page);
  await page.goto("/app/history");
  await page.reload();
  await expect(page.getByRole("heading", { name: /^So far, your tests/ })).toBeVisible();

  await page.goto("/app/settings");
  await expectUsable(page);
  await field(page, "Your password").fill(owner.password);
  await page.getByRole("button", { name: "Delete my account for good" }).click();
  await expect(page).toHaveURL(/\/account-deleted$/);
  await signIn(page, owner.email, owner.password);
  await expect(page.getByText("That email and password don't match.")).toBeVisible();
});

test("wrong passwords are stopped, then the right one too", async ({
  inside: page,
  owner,
}) => {
  for (let n = 0; n < 10; n++) {
    await signIn(page, owner.email, `wrong-password-${n}`);
    await expect(page.getByText("That email and password don't match.")).toBeVisible();
  }
  await signIn(page, owner.email, owner.password);
  await expect(page.getByText("Too many tries.")).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
});

test("pages for accounts need a sign-in", async ({ inside: page }) => {
  for (const path of ["/app", "/app/settings", "/app/welcome", "/app/history"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/login$/);
  }
});

test("a half-finished test reopens on its step, matching the server's page", async ({
  inside: page,
  owner,
}) => {
  const problems: string[] = [];
  page.on("console", (message) => {
    if (/hydrat|didn't match/i.test(message.text())) problems.push(message.text());
  });
  await signIn(page, owner.email, owner.password);
  await page.getByLabel("Business name").fill("Made-up Bin Cleaning");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/app\/settings$/);

  await page.goto("/app/start");
  await page.getByRole("button", { name: /^Door hangers next to your customers/ }).click();
  const current = page.locator("[aria-current=step]");
  await expect(current).toContainText("Area");

  await page.reload();
  await expect(current).toContainText("Area");
  expect(problems).toEqual([]);
});

test("a flyer's scan code opens its offer for anyone, and counts the scan", async ({
  inside: page,
  owner,
  browser,
}) => {
  test.setTimeout(120_000);
  await signIn(page, owner.email, owner.password);
  await page.getByLabel("Business name").fill("Made-up Bin Cleaning");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL(/\/app\/settings$/);
  await page.getByLabel("I do one-time jobs").check();
  await field(page, "Price for one job").fill("50");
  await field(page, "Direct cost for one job").fill("15");
  await field(page, "Marketing budget").fill("120");
  await field(page, "New customers you can take on").fill("10");
  await page.getByRole("button", { name: /^Save/ }).first().click();
  await saved(page);
  await page.goto("/app/neighborhoods");
  await page.getByRole("checkbox", { name: "Woodbridge", exact: true }).check();
  await expect(page.getByText("1 of 35")).toBeVisible();
  await saved(page);

  await page.goto("/app/start");
  await page.getByRole("button", { name: "Plan it for me" }).click();
  await page.getByRole("button", { name: /^Save this plan/ }).click();
  const anyway = page.getByRole("dialog").getByRole("button", { name: "Save it anyway" });
  if (await anyway.isVisible()) await anyway.click();
  await expect(page.getByRole("heading", { name: "How to run it" })).toBeVisible();
  await saved(page);

  await page.getByRole("button", { name: "Make the flyer" }).click();
  await expect(page.getByText("0 scans so far")).toBeVisible();
  await field(page, "Contact line on the flyer").fill("Call 555-0100");
  await page.getByRole("button", { name: "Save contact line" }).click();
  await expect(page.getByText("Saved.")).toBeVisible();
  await page.getByRole("button", { name: "Start test", exact: true }).click();
  await saved(page);
  const promo = (
    await page.getByText(/^[A-Z]+-[A-Z0-9]+$/).first().textContent()
  )!.trim();
  const href = await page.getByRole("link", { name: "See the page a scan opens" }).getAttribute("href");
  const scanPath = new URL(href!).pathname;
  expect(scanPath).toMatch(/^\/c\/[A-Za-z0-9_-]{22}$/);

  // A neighbor's phone: no access code, no account.
  const phone = await browser.newContext({
    extraHTTPHeaders: { "x-real-ip": `phone-${randomBytes(6).toString("hex")}` },
  });
  const neighbor = await phone.newPage();
  const counted = neighbor.waitForResponse((response) => response.url().endsWith("/scan"));
  await neighbor.goto(scanPath);
  await expect(neighbor.getByRole("heading", { name: "Made-up Bin Cleaning" })).toBeVisible();
  await expect(neighbor.getByText("One visit: $50")).toBeVisible();
  await expect(neighbor.getByText(promo, { exact: true })).toBeVisible();
  await expect(neighbor.getByText("Call 555-0100")).toBeVisible();
  expect((await counted).status()).toBe(204);
  // The same phone again doesn't count twice.
  await neighbor.reload();
  await expect(neighbor.getByText("Call 555-0100")).toBeVisible();
  expect(await phone.cookies()).toEqual([]);
  await phone.close();

  await page.reload();
  await expect(page.getByText("1 scan so far")).toBeVisible();
});
