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
