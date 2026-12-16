import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

/**
 * Scans pages with axe, an automatic accessibility checker, against the WCAG
 * 2.2 A and AA rules. It finds about half of all problems, so the checks by
 * hand in CLAUDE.md still apply.
 */
async function expectAccessible(page: Page) {
  await page.waitForLoadState("networkidle");
  // Scan the settled page: the title is set and fades have finished.
  await expect(page).toHaveTitle(/SignalQuest AI/);
  await page.evaluate(() =>
    Promise.all(document.getAnimations().map(({ finished }) => finished)),
  );
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const found = violations.flatMap(({ id, help, nodes }) =>
    nodes.map(
      ({ target, failureSummary }) =>
        `${page.url()} ${id} (${help}) at ${target.join(" ")}: ${failureSummary}`,
    ),
  );
  expect.soft(found).toEqual([]);
}

const demo = "/demo/trash-can-cleaning";
const PAGES = [
  "/",
  "/demo",
  demo,
  `${demo}/neighborhoods`,
  `${demo}/start`,
  `${demo}/lab`,
  `${demo}/history`,
  `${demo}/settings`,
  "/demo/lawn-care",
  "/demo/lawn-care/history",
  "/login",
  "/signup",
  "/forgot-password",
  "/preview-access",
];

for (const look of ["light", "dark"] as const) {
  test(`every page passes the accessibility scan, ${look}`, async ({ inside }) => {
    await inside.addInitScript((value) => {
      localStorage.setItem("signalquest-look", value);
    }, look);
    for (const path of PAGES) {
      await inside.goto(path);
      await expectAccessible(inside);
    }
  });

  test(`compared tests pass the scan, side by side and in full, ${look}`, async ({
    inside,
  }) => {
    await inside.addInitScript((value) => {
      localStorage.setItem("signalquest-look", value);
    }, look);
    await inside.goto(`${demo}/lab`);
    await inside.getByRole("button", { name: /^Compare \d/ }).click();
    await expect(inside.getByRole("heading", { name: "Side by side" })).toBeVisible();
    await inside.getByText("Every number for each test").click();
    await expectAccessible(inside);
  });

  test(`a test passes the scan while planned, logged and finished, ${look}`, async ({
    inside,
  }) => {
    await inside.addInitScript((value) => {
      localStorage.setItem("signalquest-look", value);
    }, look);
    await inside.goto(`${demo}/start`);
    await inside.getByRole("button", { name: "Plan it for me" }).click();
    await expectAccessible(inside);
    await inside.getByRole("button", { name: "Save this plan anyway" }).click();
    await inside.getByRole("dialog").getByRole("button", { name: "Save it anyway" }).click();
    await expect(inside.getByRole("button", { name: "Start test", exact: true })).toBeVisible();
    await expectAccessible(inside);
    await inside.getByRole("button", { name: "Start test", exact: true }).click();
    await inside.getByRole("link", { name: "Log results" }).last().click();
    await expect(inside.getByRole("heading", { name: "Log today" })).toBeVisible();
    await inside
      .getByRole("button", { name: "One more: New customers", exact: true })
      .click();
    await inside.getByRole("button", { name: "Save today" }).click();
    await inside.getByText("They gave the promo code").click();
    await expectAccessible(inside);
    await inside.getByRole("button", { name: "Use the detailed form" }).click();
    await expect(inside.getByRole("heading", { name: "Log a shift" })).toBeVisible();
    await expectAccessible(inside);
    await inside.getByRole("button", { name: "Back to the quick form" }).click();
    await inside.getByText("They gave the promo code").click();
    // Started today, so it ends early and asks whether it's really over.
    await inside.getByText("No, it's over").click();
    await expectAccessible(inside);
    await inside.getByRole("button", { name: "Finish test" }).click();
    await inside.getByRole("dialog").getByRole("button", { name: "Finish test" }).click();
    await expect(inside.getByText(/It (paid off|didn't pay off)/)).toBeVisible();
    await inside.getByText("See all the numbers").click();
    await expectAccessible(inside);
  });
}
