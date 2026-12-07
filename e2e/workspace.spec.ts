import { expect, test } from "@playwright/test";
import { startDemo } from "../server/tests/demo-server";

let server: Awaited<ReturnType<typeof startDemo>>;
test.beforeAll(async () => {
  server = await startDemo({ MONGODB_URI: "" });
});
test.afterAll(async () => {
  await server?.stop();
});

test("navigate between pages, share a screen and open market details", async ({
  page,
}) => {
  await page.goto(server.url + "/heatmap");
  await expect(page).toHaveTitle("Heatmap · World Markets Globe");
  await page.getByLabel("Show flags").check();
  await expect(page.locator(".heat-tile .flag").first()).toBeVisible();
  await page.getByLabel("Group by").selectOption("Status");
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").fill("Screener");
  await dialog.getByRole("link", { name: "Screener" }).click();
  await page.getByLabel("Search", { exact: true }).fill("Nikkei");
  await expect(page).toHaveURL(/q=Nikkei/);
  await page.reload();
  await expect(page.getByLabel("Search", { exact: true })).toHaveValue(
    "Nikkei",
  );
  const file = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  expect((await file).suggestedFilename()).toBe("market-screener.csv");
  await page.getByRole("link", { name: "Nikkei 225", exact: true }).click();
  await expect(page).toHaveURL(/market=jpn/);
  await page.goBack();
  await expect(page).toHaveTitle("Screener · World Markets Globe");
  await page.keyboard.press("Escape");
  await page.locator("h1").click();
  await page.keyboard.press("g");
  await page.keyboard.press("c");
  await expect(
    page.getByRole("heading", { name: "Compare", exact: true }),
  ).toBeVisible();
  // Explicit browser fixture exercises the chart even on a freshly initialized SQLite database.
  await page.route("**/api/markets/*/history?range=1Y", (route) =>
    route.fulfill({
      json: {
        bars: [
          { day: "2026-01-05", close: 100 },
          { day: "2026-01-06", close: 102 },
          { day: "2026-01-07", close: 101 },
        ],
      },
    }),
  );
  await page.getByLabel("Range", { exact: true }).selectOption("1Y");
  await expect(
    page
      .getByLabel("Relative index performance chart")
      .locator("canvas")
      .first(),
  ).toBeVisible();
  await expect(page).toHaveURL(/range=1Y/);
  await expect(
    page.getByRole("heading", { name: "Correlation of daily returns" }),
  ).toBeVisible();
});

test("mobile pages and named watchlists persist across navigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(server.url + "/watchlist");
  await page.getByLabel("New list name").fill("Asia desks");
  await page.getByRole("button", { name: "Create list" }).click();
  await page.getByLabel("Add index").selectOption("jpn");
  await page.getByLabel("Add index").selectOption("ind");
  await page
    .getByRole("button", { name: /Move .* up/ })
    .nth(1)
    .click();
  await expect(page.locator("tbody tr").first()).toContainText("India");
  await page.reload();
  await page
    .getByRole("combobox", { name: "Watchlist", exact: true })
    .selectOption({ label: "Asia desks" });
  await expect(page.locator("tbody tr").first()).toContainText("India");
  await page.getByRole("button", { name: "Remove Nikkei 225" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  for (const label of ["Calendar", "Hours", "Data status", "Settings"]) {
    await page.getByRole("button", { name: "More", exact: true }).click();
    await page
      .getByRole("dialog")
      .getByRole("link", { name: label, exact: true })
      .click();
    await expect(page).toHaveTitle(label + " · World Markets Globe");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(label);
    if (label === "Calendar") {
      await page.getByLabel("My watchlist").check();
      await expect(
        page.getByText("No saved indices match", { exact: false }),
      ).toHaveCount(0);
    }
  }
  await page.getByLabel("Default landing page").selectOption("/hours");
  await page.goto(server.url);
  await expect(page).toHaveURL(/\/hours$/);
  await page.goto(server.url + "/?market=jpn");
  await expect(page.getByRole("heading", { name: "Nikkei 225" })).toBeVisible();
});
