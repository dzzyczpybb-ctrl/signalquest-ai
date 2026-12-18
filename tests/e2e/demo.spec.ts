import { expect, expectUsable, runOneTest, test } from "./fixtures";

for (const workspace of ["trash-can-cleaning", "lawn-care"])
  test(`${workspace}: the whole loop works and is remembered`, async ({ inside }) => {
    const basePath = `/demo/${workspace}`;
    await runOneTest(inside, basePath);
    await inside.goto(`${basePath}/history`);
    await inside.reload();
    await expect(inside.getByText("$55").first()).toBeVisible();
  });

test("a test can be set up one step at a time", async ({ inside }) => {
  const demo = "/demo/trash-can-cleaning";
  await inside.goto(demo);
  await inside.getByRole("link", { name: "Start a test" }).first().click();
  // The tests run without AI or web search, so the idea lookup stays hidden.
  await expect(inside.getByRole("heading", { name: "Around the neighborhood" })).toBeVisible();
  await expect(inside.getByRole("heading", { name: "More ideas from the web" })).toHaveCount(0);
  await inside.getByRole("button", { name: /^Flyers on bins on trash day/ }).click();

  await expect(
    inside.getByRole("heading", { name: /Where do you want to try it/ }),
  ).toBeFocused();
  await expect(inside.getByRole("radio", { name: /Northwood/ })).toBeChecked();
  await inside.getByRole("button", { name: "Next" }).click();

  await inside.getByLabel("How many homes?").fill("500");
  await expect(inside.getByLabel("Marketing spend")).toHaveValue("100");
  await inside.getByRole("button", { name: "Next" }).click();

  await expect(inside.getByLabel("Most likely")).toHaveValue("2");
  // At $68 a customer two would pay off, so the owner expects only one.
  await inside.getByLabel("Most likely").fill("1");
  await inside.getByRole("button", { name: "Check my plan" }).click();
  await expect(
    inside.getByRole("heading", { name: "Bin-day flyers in Northwood" }),
  ).toBeVisible();
  await expect(inside.getByText("Not expected to pay off in 30 days")).toBeVisible();

  await inside.getByRole("button", { name: "Save this plan anyway" }).click();
  await inside.getByRole("dialog").getByRole("button", { name: "Save it anyway" }).click();
  await expect(
    inside.getByRole("heading", { level: 1, name: "Bin-day flyers in Northwood" }),
  ).toBeVisible();
  await expect(inside.getByRole("heading", { name: "How to run it" })).toBeVisible();
  await inside.reload();
  // The printed plan repeats this, hidden on screen.
  await expect(
    inside.getByText("Print the promo code on every flyer").filter({ visible: true }),
  ).toBeVisible();

  // A one-page plan to carry, shown only on paper, always light.
  await inside.evaluate(() => {
    localStorage.setItem("signalquest-look", "dark");
    window.print = () => document.documentElement.setAttribute("data-printed", "");
  });
  await inside.getByRole("button", { name: "Print this plan" }).click();
  await expect(inside.locator("html")).toHaveAttribute("data-printed");
  const sheet = inside.getByRole("article", { name: "Printable plan" });
  await expect(sheet).toBeHidden();
  await inside.emulateMedia({ media: "print" });
  await expect(sheet).toBeVisible();
  await expect(inside.getByRole("heading", { name: "How to run it" })).toBeHidden();
  await expect(inside.getByRole("navigation", { name: "Main" })).toHaveCount(0);
  await expect(sheet.getByText("Reach 500 homes.")).toBeVisible();
  await expect(sheet.getByText(/^NORTH-[A-Z0-9]{3}$/)).toBeVisible();
  await expect(sheet.getByText("Finish on day 30")).toBeVisible();
  await expect(sheet.getByText(/founder's former trash-can business.+no real results/)).toBeVisible();
  await expect(sheet.getByRole("row")).toHaveCount(31);
  const ink = await sheet
    .getByRole("heading", { level: 1 })
    .evaluate((heading) => getComputedStyle(heading).color);
  expect(ink).toBe("rgb(16, 19, 26)");
  await inside.emulateMedia({ media: "screen" });
});

test("a day is logged with big buttons, and finishing takes three questions", async ({
  inside,
}) => {
  const demo = "/demo/trash-can-cleaning";
  await inside.goto(`${demo}/start`);
  await inside.getByRole("button", { name: "Plan it for me" }).click();
  // Bin-day flyers in Northwood: $40 for 200 homes, likely to pay off.
  await inside.getByRole("button", { name: "Save this plan", exact: true }).click();
  await inside.getByRole("button", { name: "Start test", exact: true }).click();
  await inside.getByRole("link", { name: "Log results" }).last().click();

  const more = (name: string) =>
    inside.getByRole("button", { name: `One more: ${name}`, exact: true });
  await more("New customers").click();
  await more("New customers").click();
  await more("New customers").click();
  await inside.getByRole("button", { name: "Add 50: Homes reached" }).click();
  await inside.getByRole("button", { name: "Save today" }).click();
  await expect(inside.getByText("3 new customers and 50 homes saved for today.")).toBeVisible();
  await expect(inside.getByText("So far: 3 new customers · 50 homes · 1 day.")).toBeVisible();

  await expect(inside.getByText("Your daily logs add up to 3.")).toBeVisible();
  await inside.getByText("They gave the promo code").click();
  // $210 at the usual $70, $6 to do the work, $40 of flyers.
  await expect(inside.getByText("You made $164 after costs")).toBeVisible();
  // Started today, so it ends early: it won't finish until this is answered.
  await inside.getByRole("button", { name: "Finish test" }).click();
  await expect(inside.getByText("Say whether more customers could still come.")).toBeVisible();
  await inside.getByText("No, it's over").click();
  await expectUsable(inside);
  await inside.getByRole("button", { name: "Finish test" }).click();
  await inside.getByRole("dialog").getByRole("button", { name: "Finish test" }).click();

  await expect(
    inside.getByRole("heading", { name: "You made $164 after costs" }),
  ).toBeVisible();
  await expect(inside.getByText("It paid off")).toBeVisible();
  await inside.getByText("See all the numbers").click();
  await expect(inside.getByText("$210", { exact: true })).toBeVisible();
  await inside.goto(`${demo}/history`);
  await expect(
    inside.getByRole("heading", { name: "So far, your tests made $164 after costs" }),
  ).toBeVisible();
});

test("plan it for me fills in every step, and says why", async ({ inside }) => {
  await inside.goto("/demo/trash-can-cleaning/start");
  await inside.getByRole("button", { name: "Plan it for me" }).click();
  await expect(inside.getByText("We filled this in for you")).toBeVisible();
  await expect(inside.getByText("Likely to pay off")).toBeVisible();
  await inside.getByRole("button", { name: "Change where" }).click();
  await expect(inside.getByRole("radio", { checked: true })).toHaveCount(1);
});

test("the map draws, and choosing an area is remembered", async ({ inside }) => {
  await inside.goto("/demo/trash-can-cleaning/neighborhoods");
  await expect(inside.getByText("3 of 35")).toBeVisible();
  // The zoom buttons work only once the map has drawn.
  await expect(inside.locator(".maplibregl-canvas")).toBeVisible();
  await expect(inside.getByText("Loading the map")).toBeHidden();
  const area = inside.getByRole("checkbox", { name: "Great Park", exact: true });
  await area.check();
  await expect(inside.getByText("4 of 35")).toBeVisible();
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
  await expect(inside.getByText("4 of 35")).toBeVisible();
  // So can streets, from their list.
  await inside
    .getByRole("button", { name: "See the streets in Northwood", exact: true })
    .click();
  await inside.getByRole("checkbox").first().check();
  await expect(inside.getByText("1 of 243")).toBeVisible();
});

test("streets are marked from the list or the map, and remembered", async ({
  inside,
}) => {
  await inside.goto("/demo/trash-can-cleaning/neighborhoods");
  await expect(inside.getByText("Loading the map")).toBeHidden();
  await inside
    .getByRole("button", { name: "See the streets in Woodbridge" })
    .click();
  await expect(inside.getByText("0 of 314")).toBeVisible();
  await inside.getByLabel("Find a street").fill("firwood");
  const street = inside.getByRole("checkbox", { name: "Firwood", exact: true });
  await street.check();
  await expect(inside.getByText("1 of 314")).toBeVisible();
  await expectUsable(inside);

  // Streets are close together here, so one of these taps has to land on one.
  const map = inside.locator(".maplibregl-canvas");
  const { width, height } = (await map.boundingBox())!;
  await expect(async () => {
    for (const [x, y] of [
      [0.55, 0.35],
      [0.6, 0.6],
      [0.45, 0.55],
    ]) {
      if (!(await inside.getByText("1 of 314").isVisible())) break;
      await map.click({ position: { x: width * x, y: height * y } });
    }
    await expect(inside.getByText("2 of 314")).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 15_000 });

  await inside.getByRole("button", { name: "All areas" }).click();
  await expect(inside.getByText("2 of 314 streets")).toBeVisible();
  await inside.reload();
  await inside
    .getByRole("button", { name: "See the streets in Woodbridge" })
    .click();
  await inside.getByLabel("Find a street").fill("firwood");
  await expect(street).toBeChecked();
  await street.uncheck();
  await expect(inside.getByText("1 of 314")).toBeVisible();
});

test("streets can be marked while logging a shift", async ({ inside }) => {
  const demo = "/demo/trash-can-cleaning";
  await inside.goto(`${demo}/lab`);
  await inside.getByRole("button", { name: /^Compare \d/ }).click();
  // At $68 a customer flyers are expected to pay off, so no warning first.
  await inside.getByRole("button", { name: /^Plan this test: Flyers/ }).click();
  // The tests run without AI, so the wording helper stays hidden.
  await expect(inside.getByRole("heading", { name: /^Wording for your/ })).toHaveCount(0);
  await inside.getByRole("button", { name: "Start test", exact: true }).click();
  await inside.getByRole("link", { name: "Log results" }).last().click();
  await inside.getByText("Which streets did you do? (optional)").click();
  const streets = inside.locator("details").getByRole("checkbox");
  await streets.first().check();
  await streets.nth(1).check();
  await expect(inside.getByText("2 ticked")).toBeVisible();
  await expectUsable(inside);
  await inside.getByRole("textbox", { name: "Homes reached", exact: true }).fill("40");
  await inside.getByRole("button", { name: "Save today" }).click();
  await expect(inside.getByText("0 new customers and 40 homes saved for today.")).toBeVisible();
  await expect(inside.getByText("2 ticked")).toBeHidden();
  await inside.goto(`${demo}/neighborhoods`);
  await expect(inside.getByText(/ 2 of \d+ streets$/)).toBeVisible();
});

test("search jumps to pages and to areas on the map", async ({ inside }) => {
  await inside.goto("/demo/trash-can-cleaning");
  await expect(inside.getByRole("heading", { level: 1 })).toBeVisible();
  await inside.keyboard.press("ControlOrMeta+k");
  const box = inside.getByRole("searchbox", { name: "Search pages, tests and areas" });
  await box.fill("great");
  await box.press("Enter");
  await expect(inside).toHaveURL(/\/neighborhoods$/);
  await expect(inside.getByRole("heading", { name: "Great Park", exact: true })).toBeVisible();

  await inside.getByRole("button", { name: "Search pages, tests and areas" }).click();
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
  await expect(panel.getByText("$154", { exact: true })).toBeVisible();
  // One fewer customer, each worth $68.
  await panel.getByRole("slider", { name: "New customers, likely" }).press("ArrowLeft");
  await expect(panel.getByText("$86", { exact: true })).toBeVisible();
  await panel.getByRole("slider", { name: "Marketing cost" }).press("End");
  await panel.getByRole("slider", { name: "New customers, likely" }).press("Home");
  await expect(panel.getByText(/wouldn't recommend it|leave this test out/)).toBeVisible();
  await expectUsable(inside);
  await inside.reload();
  await expect(panel.getByText("$154", { exact: true })).toBeVisible();
});

test("compared tests sit side by side on one screen", async ({ inside }) => {
  await inside.goto("/demo/trash-can-cleaning/lab");
  await inside.getByRole("button", { name: /^Compare \d/ }).click();
  const table = inside.getByRole("region", { name: "Side by side" }).getByRole("table");
  await expect(table.getByRole("columnheader")).toHaveText([
    /^1\. Referrals in Greenwood \(Tustin\)\s*Recommended$/,
    "2. Flyers in Northwood",
    "3. Digital ads in University Park",
  ]);
  const likely = table.getByRole("row", { name: /^Likely net, 30 days/ });
  await expect(likely.getByRole("cell")).toHaveText([
    /^\$154/,
    /^\$66/,
    /^\$36/,
  ]);
  // Every test can be planned straight from its column.
  await expect(table.getByRole("button", { name: /^Plan this test/ })).toHaveCount(3);
  // The tests run without AI, so the AI helper stays hidden.
  await expect(inside.getByRole("heading", { name: "In plain words" })).toHaveCount(0);
  await expectUsable(inside);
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
    `${demo}/start`,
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

test("motion plays, and stops for people who ask for less", async ({ inside }) => {
  const dotMotion = async () => {
    await inside.goto("/demo/lawn-care/history");
    await inside.locator("tbody th a").first().click();
    const dot = inside.locator('[style*="--glide-from"]').first();
    await expect(dot).toBeVisible();
    return dot.evaluate((element) => getComputedStyle(element).animationName);
  };
  expect(await dotMotion()).toBe("glide");
  await inside.emulateMedia({ reducedMotion: "reduce" });
  expect(await dotMotion()).toBe("none");
});

test("a demo flyer prints with its scan code, and its scans are made up", async ({
  inside,
}) => {
  await inside.addInitScript(() => {
    window.print = () => document.documentElement.setAttribute("data-printed", "");
  });
  await inside.goto("/demo/trash-can-cleaning/start");
  await inside.getByRole("button", { name: "Plan it for me" }).click();
  await inside.getByRole("button", { name: /^Save this plan/ }).click();
  const anyway = inside.getByRole("dialog").getByRole("button", { name: "Save it anyway" });
  if (await anyway.isVisible()) await anyway.click();
  await inside.getByRole("button", { name: "Start test", exact: true }).click();
  await inside.getByRole("button", { name: "Make the flyer" }).click();
  await expect(inside.getByText("Simulated scans")).toBeVisible();
  await inside.getByRole("button", { name: "Add a made-up scan" }).click();
  await expect(inside.getByText("1 scan so far, all made up in this demo")).toBeVisible();
  await inside.reload();
  await expect(inside.getByText("1 scan so far, all made up in this demo")).toBeVisible();
  const href = await inside.getByRole("link", { name: "See a sample scan page" }).getAttribute("href");
  expect(new URL(href!).pathname).toBe("/c/sample");

  await inside.getByRole("button", { name: "Print the flyer" }).click();
  await expect(inside.locator("html")).toHaveAttribute("data-printed");
  await inside.emulateMedia({ media: "print" });
  const flyer = inside.getByRole("article", { name: "Printable flyer" });
  await expect(flyer).toBeVisible();
  await expect(flyer.getByRole("img", { name: /scan code/i })).toBeVisible();
  await expect(flyer.getByText("Or mention this code when you book:")).toBeVisible();
});

test("the home page example shows what you could make or lose", async ({ inside }) => {
  await inside.goto("/");
  await expect(inside.getByText("You'd make $55")).toBeVisible();
  const slider = inside.getByRole("slider", { name: "Say this many sign up" });
  await slider.fill("0");
  await expect(inside.getByText("You'd lose $50")).toBeVisible();
  await slider.fill("2");
  await expect(inside.getByText("You'd make $20")).toBeVisible();
  await inside.getByRole("link", { name: "See how it works" }).click();
  await expect(inside.getByRole("heading", { name: "Four steps, one test at a time" })).toBeInViewport();
});
