import { randomUUID } from "node:crypto";
import { test as base, expect, type Page } from "@playwright/test";
import { CODE } from "./settings";

export { expect };

/** A made-up internet address, so one test's tries don't count against another. */
const someAddress = () => `test-${randomUUID()}`;

export const test = base.extend<{ problems: string[]; inside: Page }>({
  extraHTTPHeaders: async ({}, provide) => {
    await provide({ "x-real-ip": someAddress() });
  },

  /** Every test fails if the browser reports an error or blocks something. */
  problems: [
    async ({ page }, provide) => {
      const problems: string[] = [];
      page.on("pageerror", (error) => problems.push(error.stack ?? error.message));
      page.on("console", (message) => {
        if (message.type() === "error")
          problems.push(
            `${message.text()} at ${page.url()} (${message.location().url}:${message.location().lineNumber}:${message.location().columnNumber})`,
          );
      });
      await provide(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],

  /** A visitor who has already entered the access code. */
  inside: async ({ page, context }, provide) => {
    await context.request.post("/preview-access/enter", { form: { code: CODE } });
    await provide(page);
  },
});

/** Compares tests, plans one, logs a shift and finishes it. */
export async function runOneTest(page: Page, basePath: string) {
  const amount = (name: string) => page.getByRole("textbox", { name, exact: true });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.goto(`${basePath}/lab`);
  await page.getByRole("button", { name: /^Compare \d/ }).click();
  await expect(page.getByText("Recommended next test")).toBeVisible();
  await page.getByRole("button", { name: /^Plan this test: / }).first().click();
  await button("Start test").click();
  await page.getByRole("link", { name: "Log results" }).last().click();
  // The demos open the quick form. This loop checks the detailed one.
  await expect(
    page.getByRole("heading", { name: /^(Log today|Log a shift)$/ }),
  ).toBeVisible();
  const detailed = page.getByRole("button", { name: "Use the detailed form" });
  if (await detailed.isVisible()) await detailed.click();
  await expect(page.getByRole("heading", { name: "Log a shift" })).toBeVisible();

  const shift = page.locator("form", { hasText: "Add shift" });
  await shift.getByLabel("Spent").fill("40");
  await shift.getByLabel("Enquiries").fill("6");
  await shift.getByLabel("New customers").fill("3");
  await shift.getByLabel(/Homes reached|Offers made/).fill("20");
  await button("Add shift").click();
  await expect(page.getByText("1 shift logged")).toBeVisible();

  await button("Fill in from shifts").click();
  await amount("Revenue from them").fill("150");
  await amount("Direct costs to serve them").fill("45");
  await amount("One-off extra costs").fill("10");
  await page
    .getByLabel("How do you know they came from this test?")
    .selectOption("promo_code");
  await button("Finish test").first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Finish test" }).click();

  // $150 revenue - $45 direct - $40 marketing - $10 extra.
  // The demos lead with the answer; accounts show the forecast first.
  await expect(
    page.getByRole("heading", {
      name: /^(Forecast and actual result|You made \$55 after costs)$/,
    }),
  ).toBeVisible();
  await expect(page.getByText("$55").first()).toBeVisible();
}

/** Nothing hangs off the side, and every control can be named and tapped. */
export async function expectUsable(page: Page) {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const faults = await page.evaluate(() => {
    const found: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth) found.push("scrolls sideways");
    const visible = (element: Element) => element.checkVisibility();
    const headings = [...document.querySelectorAll("h1")].filter(visible);
    if (headings.length !== 1) found.push(`${headings.length} main headings`);
    for (const control of document.querySelectorAll<HTMLElement>(
      "button, a[href], input:not([type=hidden]), select, textarea, summary",
    )) {
      if (!visible(control) || control.closest("nextjs-portal")) continue;
      const labels = (control as HTMLInputElement).labels;
      const name =
        control.getAttribute("aria-label") ||
        control.textContent?.trim() ||
        labels?.[0]?.innerText ||
        control.title;
      if (!name) found.push(`no name: ${control.outerHTML.slice(0, 120)}`);
      // A tick box counts with its label. Links inside a sentence are exempt.
      const target = labels?.[0]?.contains(control) ? labels[0] : control;
      const { height } = target.getBoundingClientRect();
      const isInText = getComputedStyle(control).display === "inline";
      // The skip link is 1px wide until it is focused.
      if (height > 0 && height < 43.5 && !isInText && !control.matches(".sr-only"))
        found.push(`${Math.round(height)}px tall: ${name}`);
    }
    return found;
  });
  expect(faults, page.url()).toEqual([]);
}
