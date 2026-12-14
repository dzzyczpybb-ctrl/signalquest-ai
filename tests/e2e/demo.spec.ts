import { expect, expectUsable, runOneTest, test } from "./fixtures";

for (const workspace of ["trash-can-cleaning", "lawn-care"])
  test(`${workspace}: the whole loop works and is remembered`, async ({ inside }) => {
    const basePath = `/demo/${workspace}`;
    await runOneTest(inside, basePath);
    await inside.goto(`${basePath}/history`);
    await inside.reload();
    await expect(inside.getByText("$55").first()).toBeVisible();
  });

test("the map draws, and choosing an area is remembered", async ({ inside }) => {
  await inside.goto("/demo/trash-can-cleaning/neighborhoods");
  await expect(inside.getByText("3 of 34")).toBeVisible();
  // The zoom buttons work only once the map has drawn.
  await expect(inside.locator(".maplibregl-canvas")).toBeVisible();
  await expect(inside.getByText("Loading the map")).toBeHidden();
  const area = inside.getByRole("checkbox", { name: "Great Park", exact: true });
  await area.check();
  await expect(inside.getByText("4 of 34")).toBeVisible();
  await inside.reload();
  await expect(area).toBeChecked();
});

test("areas can still be chosen when the map can't load", async ({ inside }) => {
  // A wrong answer rather than a lost connection, which browsers log themselves.
  await inside.route("**/map/irvine-base.geojson", (route) =>
    route.fulfill({ body: "not a map" }),
  );
  await inside.goto("/demo/trash-can-cleaning/neighborhoods");
  await expect(inside.getByText("Loading the map")).toBeHidden();
  await expect(inside.getByText(/map (couldn't|didn't|can't)/i)).toBeVisible();
  await inside.getByRole("checkbox", { name: "Great Park", exact: true }).check();
  await expect(inside.getByText("4 of 34")).toBeVisible();
});

test("search jumps to pages and to areas on the map", async ({ inside }) => {
  await inside.goto("/demo/trash-can-cleaning");
  await expect(inside.getByRole("heading", { level: 1 })).toBeVisible();
  await inside.keyboard.press("ControlOrMeta+k");
  const box = inside.getByRole("searchbox", { name: "Search pages, tests and areas" });
  await box.fill("great");
  await box.press("Enter");
  await expect(inside).toHaveURL(/\/neighborhoods$/);
  await expect(inside.getByRole("heading", { name: "Great Park" })).toBeVisible();

  await inside.getByRole("button", { name: "Search", exact: true }).click();
  await box.fill("zzz");
  await expect(inside.getByText("Nothing matches")).toBeVisible();
  await box.fill("sett");
  await inside.getByRole("link", { name: /^Settings\s*Page$/ }).click();
  await expect(inside).toHaveURL(/\/settings$/);
});

test("dark mode is remembered, and every page works in it", async ({ inside }) => {
  const demo = "/demo/lawn-care";
  await inside.goto(demo);
  await inside.getByRole("button", { name: "Switch to dark mode" }).click();
  for (const path of [demo, `${demo}/history`, `${demo}/neighborhoods`, "/", "/login"]) {
    await inside.goto(path);
    await expect(inside.locator("html")).toHaveAttribute("data-look", "dark");
    await expect(
      inside.getByRole("button", { name: "Switch to light mode" }),
    ).toBeVisible();
    await expectUsable(inside);
  }
});

test("sliders try out numbers without changing the saved ones", async ({ inside }) => {
  await inside.goto("/demo/trash-can-cleaning/lab");
  await inside.getByRole("button", { name: /^Compare \d/ }).click();
  const panel = inside.getByRole("region", { name: "Try different numbers" });
  await expect(panel.getByText("$55", { exact: true })).toBeVisible();
  // One fewer customer, each worth $35.
  await panel.getByRole("slider", { name: "New customers, likely" }).press("ArrowLeft");
  await expect(panel.getByText("$20", { exact: true })).toBeVisible();
  await panel.getByRole("slider", { name: "Marketing cost" }).press("End");
  await expect(panel.getByText(/wouldn't recommend it|leave this test out/)).toBeVisible();
  await expectUsable(inside);
  await inside.reload();
  await expect(panel.getByText("$55", { exact: true })).toBeVisible();
});

test("the results report prints light, with its data label", async ({ inside }) => {
  await inside.addInitScript(() => {
    localStorage.setItem("signalquest-look", "dark");
    window.print = () => document.documentElement.setAttribute("data-printed", "");
  });
  await inside.goto("/demo/lawn-care/history");
  await inside.getByRole("button", { name: "Print report" }).click();
  await expect(inside.locator("html")).toHaveAttribute("data-printed");
  await inside.emulateMedia({ media: "print" });
  await expect(inside.getByText("Simulated data").first()).toBeVisible();
  await expect(inside.getByText("Report made")).toBeVisible();
  await expect(inside.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  const ink = await inside
    .getByRole("heading", { level: 1 })
    .evaluate((heading) => getComputedStyle(heading).color);
  expect(ink).toBe("rgb(16, 19, 26)");
});

test("every page fits the screen and can be used", async ({ inside }) => {
  const demo = "/demo/trash-can-cleaning";
  for (const path of [
    "/",
    "/demo",
    demo,
    `${demo}/neighborhoods`,
    `${demo}/lab`,
    `${demo}/recommendation`,
    `${demo}/history`,
    `${demo}/settings`,
    "/login",
    "/signup",
    "/forgot-password",
    "/preview-access",
  ]) {
    await inside.goto(path);
    await inside.waitForLoadState("networkidle");
    await expectUsable(inside);
  }
});
