import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { startDemo } from "../server/tests/demo-server";

let server: Awaited<ReturnType<typeof startDemo>>;
test.beforeAll(async () => {
  server = await startDemo();
});
test.afterAll(async () => {
  await server?.stop();
});

test("Screener uses the initial market response when the stream only sends a heartbeat", async ({ page }) => {
  await page.addInitScript(() => {
    class HeartbeatStream extends EventTarget {
      onopen?: () => void;
      constructor() {
        super();
        queueMicrotask(() => {
          this.onopen?.();
          this.dispatchEvent(new MessageEvent("heartbeat", { data: "{}" }));
        });
      }
      close() {}
    }
    Object.defineProperty(window, "EventSource", { value: HeartbeatStream });
  });
  await page.goto(server.url + "/screener?q=Nikkei");
  await expect(page.getByLabel("Search", { exact: true })).toHaveValue("Nikkei");
  await expect(page.getByRole("link", { name: "Nikkei 225", exact: true })).toBeVisible();
});

test("Screener diagrams share their selections, exports and filters", async ({ page }) => {
  await page.goto(server.url + "/screener");
  const screen = page.getByRole("main");
  const results = screen.getByRole("complementary", { name: "Matching markets" });
  const links = results.getByRole("link");
  const switchTo = (name: string) => screen.getByRole("button", { name, exact: true }).click();
  await expect(screen.getByRole("button", { name: "Sankey" })).toHaveAttribute("aria-pressed", "true");
  const europe = screen.getByRole("button", { name: /^Region Europe,/ });
  await europe.click();
  const count = Number((await europe.getAttribute("aria-label"))!.match(/\d+/)![0]);
  await expect(links).toHaveCount(count);
  await expect(page).toHaveURL(/focus=Region.Europe/);
  await page.reload();
  await expect(europe).toHaveAttribute("aria-pressed", "true");
  await expect(links).toHaveCount(count);
  const download = page.waitForEvent("download");
  await switchTo("Export CSV");
  const csv = await readFile(await (await download).path(), "utf8");
  expect(csv.trim().split("\r\n")).toHaveLength(count + 1);
  await switchTo("Clear selection");
  const ribbon = screen.locator(".ribbon").first();
  await ribbon.focus();
  await page.keyboard.press("Enter");
  await expect(ribbon).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(ribbon).toHaveAttribute("aria-pressed", "false");

  await switchTo("Alluvial");
  await expect(screen.locator(".axis-heading")).toHaveText(["Day", "1W", "1M", "YTD"]);
  await expect(screen.locator(".ribbon").first()).toHaveAttribute("aria-label", /Day .*1W .*1M .*YTD/);
  await links.first().hover();
  await expect(screen.locator('.ribbon[data-emphasis="highlight"]')).toHaveCount(1);
  await expect(links.first().locator(".result-periods")).toContainText("YTD");
  await switchTo("Convergence");
  await expect(screen.locator(".overall-share")).toContainText("advancing");
  await switchTo("1M");
  await expect(page).toHaveURL(/period=1M/);
  await switchTo("Flow");
  await screen.getByRole("button", {name: /^Quoted,/}).click();
  await expect(results.locator(".no-return").filter({hasText:"No quote"})).toHaveCount(0);
  await screen.getByLabel("Search", { exact: true }).fill("Nikkei");
  await switchTo("Table");
  await expect(screen.getByRole("link", { name: "Nikkei 225", exact:true })).toBeVisible();
  await screen.getByRole("button", {name:"Last",exact:true}).click();
  await expect(page).toHaveURL(/sort=Last/);
  await switchTo("Sankey");
  await expect(screen.getByLabel("Search", { exact: true })).toHaveValue("Nikkei");
  await expect(links).toHaveCount(1);
});

test("mobile Screener offers filters and keeps chart controls inside the page", async ({page}) => {
  await page.setViewportSize({ width:390, height:844 });
  await page.goto(server.url + "/screener");
  const screen = page.getByRole("main");
  await screen.getByRole("button", {name:"Filters"}).click();
  await screen.getByLabel("Quotes only").check();
  await screen.getByRole("button", {name:/Filters/}).click();
  for (const name of ["Sankey","Alluvial","Convergence","Flow"]) {
    await screen.getByRole("button", {name, exact:true}).click();
    await expect(screen.locator(".diagram-stage svg")).toBeVisible();
    expect(await screen.evaluate(el => el.scrollWidth <= el.clientWidth)).toBeTruthy();
    const rects = await screen.locator(".diagram-stage button").evaluateAll(nodes =>
      nodes.map(el => el.getBoundingClientRect().toJSON()));
    for (const rect of rects) {
      expect(rect.left).toBeGreaterThanOrEqual(0);
      expect(rect.right).toBeLessThanOrEqual(390);
    }
  }
  await screen.getByLabel("Search", {exact:true}).fill("never-a-market");
  await screen.getByRole("button", {name:"Clear filters"}).click();
  await expect(screen.locator(".flow-node").first()).toBeVisible();
});

test("navigate between pages, share a screen and open market details", async ({
  page,
}) => {
  await page.goto(server.url + "/heatmap");
  await expect(page).toHaveTitle("Heatmap · World Markets Globe");
  await page.getByLabel("Show flags").check();
  await expect(page.locator(".heat-tile .flag").first()).toBeVisible();
  const withoutQuotes = page.getByLabel("Show markets without quotes");
  const firstGroup = page.locator(".heat-group").filter({ has: page.getByRole("button", { name: /No quote/ }) }).first();
  const disclosure = firstGroup.getByRole("button", { name: /No quote/ });
  await expect(withoutQuotes).not.toBeChecked();
  await expect(disclosure).toHaveAttribute("aria-expanded", "false");
  await disclosure.click();
  await expect(firstGroup.locator(".missing-grid a").first()).toBeVisible();
  await disclosure.click();
  await withoutQuotes.check();
  await expect(firstGroup.locator(".missing-grid a").first()).toBeVisible();
  await withoutQuotes.uncheck();
  await expect(firstGroup.locator(".missing-grid")).toHaveCount(0);
  await page.getByLabel("Group by").selectOption("Status");
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox").fill("Screener");
  await dialog.getByRole("link", { name: "Screener" }).click();
  await page.getByLabel("Search", { exact: true }).fill("Nikkei");
  await expect(page).toHaveURL(/q=Nikkei/);
  await page.getByLabel("Quotes only").check();
  await expect(page).toHaveURL(/quoted=1/);
  await page.reload();
  await expect(page.getByLabel("Search", { exact: true })).toHaveValue(
    "Nikkei",
  );
  await expect(page.getByLabel("Quotes only")).toBeChecked();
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
  await page.getByRole("button", { name: "1Y", exact: true }).click();
  await expect(
    page
      .getByLabel("Relative index performance chart")
      .locator("canvas")
      .first(),
  ).toBeVisible();
  await expect(page).toHaveURL(/range=1Y/);
  await page.locator(".compare-plot").hover();
  await expect(page.locator(".performance-row").first()).toContainText("Rebased");
  await page.getByRole("heading", { name: "Compare", exact: true }).hover();
  await expect(page.locator(".performance-row").first()).toContainText("2026-01-05 – 2026-01-07");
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
  await page.getByRole("button", {name: "Add Nikkei 225 to Asia desks"}).click();
  await expect(page.locator(".saved-quotes")).toContainText("Nikkei 225");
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
