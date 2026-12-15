import { test, expect } from "@playwright/test";
import { startDemo } from "../server/tests/demo-server";
import { mapTransform } from "../client/src/globe/atlas";

let server: Awaited<ReturnType<typeof startDemo>>;
test.beforeAll(async () => { server = await startDemo(); });
test.afterAll(async () => { await server?.stop(); });

test("flat map identifies countries, restores the overview and shares historical returns", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("wmg.labels", "false"));
  await page.route("**/api/returns", route => route.fulfill({
    json: { jpn: { "1M": 12.34 }, ind: { "1M": -7.89 } },
  }));
  await page.goto(server.url + "/?view=map");
  const canvas = page.getByLabel("Interactive world market map");
  // The first map loads the same country geometry as the 3D globe on a cold start.
  await expect(canvas).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".country-row").first()).toBeVisible();
  const box = (await canvas.boundingBox())!;
  const view = mapTransform(box.width,box.height,{lat:14,lng:0,zoom:1});
  for(const [lng,lat,id] of [[24,-29,"zaf"],[128,36,"kor"],[-102,40,"usa"]] as const) {
    const [x,y] = view.pixel(lng,lat);
    await canvas.click({position:{x,y}});
    await expect(page).toHaveURL(new RegExp("market="+id));
    await expect(page.locator("#market-globe")).toHaveAttribute("data-zoomed", "");
    await page.getByRole("button",{name:"Reset globe view"}).click();
    await expect(page.locator("#market-globe")).not.toHaveAttribute("data-zoomed","");
  }
  await page.getByRole("button",{name:"1M",exact:true}).click();
  await expect(page).toHaveURL(/period=1M/);
  const top = page.locator(".country-row").first();
  await expect(top).toContainText("Japan");
  await expect(top).toContainText("+12.34%");
  // The directory can render current quotes before the separate historical request completes.
  const history = page.waitForResponse(response => response.url() === server.url + "/api/returns" && response.ok());
  await page.reload();
  await history;
  await expect(top).toContainText("+12.34%", { timeout: 30_000 });
  await page.getByRole("button",{name:"3D globe"}).click();
  await expect(page.getByLabel("Interactive world market globe")).toBeVisible({timeout:30000});
  await page.getByRole("button",{name:"World map",exact:true}).click();
  await expect(canvas).toBeVisible();
  await page.setViewportSize({width:390,height:844});
  await page.getByRole("button",{name:"Expand market list"}).click();
  await expect(canvas).toBeHidden();
  await page.getByRole("button",{name:"Restore map"}).click();
  await expect(canvas).toBeVisible();
});

test("globe, directory selection and a fresh market deep link", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(server.url + "/?view=globe", { waitUntil: "domcontentloaded" });
  const canvas = page.locator(".map-host canvas");
  await expect(canvas).toBeVisible({ timeout: 45_000 });
  await expect(page.locator(".map-message")).toHaveCount(0, { timeout: 45_000 });
  await expect(page.locator(".exchange-markers, .globe-legend .open-dot")).toHaveCount(0);
  await expect(page.getByLabel("Index ticker tape").getByRole("button", { name: /Nikkei 225 \(Japan\)/ })).toBeVisible();
  expect(await canvas.evaluate(node => !!(node as HTMLCanvasElement).getContext("2d"))).toBe(info.project.name === "canvas");
  await page.getByRole("textbox", { name: "Search markets" }).fill("United States");
  await page.locator(".country-row").filter({ has: page.getByText("United States", { exact: true }) }).click();
  await expect(page.getByRole("heading", { name: "S&P 500", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/[?&]market=usa(?:&|$)/);
  await page.goto(server.url + "/?market=jpn", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Nikkei 225", exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(page).toHaveTitle(/Nikkei 225/);
  await page.getByRole("link", { name: "Privacy and data" }).click();
  await expect(page.getByRole("heading", { name: "Privacy and data" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("guests can inspect a chart and use the same watchlist on the globe and full page", async ({ page }) => {
  await page.route("**/api/markets/ind/history?range=1Y", route => route.fulfill({
    json: { bars: [{day: "2026-01-05", close: 100}, {day: "2026-01-06", close: 101}] },
  }));
  await page.goto(server.url + "/?market=ind");
  await page.getByRole("button", { name: "1Y", exact: true }).click();
  const plot = page.getByRole("slider", { name: "Inspect historical price" });
  await expect(plot).toHaveAttribute("aria-valuenow", "1");
  await page.getByRole("button", { name: "Expand globe" }).click();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "Nifty 50", exact: true })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  const detail = page.getByLabel("Market details", { exact: true });
  await expect.poll(() => detail.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  await detail.getByText("Data as of", { exact: true }).scrollIntoViewIfNeeded();
  await expect(detail.getByText("Data as of", { exact: true })).toBeInViewport();
  await page.setViewportSize({ width: 1440, height: 900 });
  await plot.press("Home");
  await expect(plot).toHaveAttribute("aria-valuenow", "0");
  await page.getByRole("button", { name: "Save to watchlist", exact: true }).click();
  await expect(page.getByRole("button", { name: "Saved to watchlist" })).toBeVisible();
  await page.getByRole("tab", { name: "Watchlist" }).click();
  await expect(page.getByRole("tabpanel")).toContainText("Nifty 50");
  await page.getByRole("link", { name: "Manage lists" }).click();
  await expect(page.getByRole("table")).toContainText("Nifty 50");
  await page.getByRole("link", { name: "Overview", exact: true }).click();
  await page.getByRole("button", { name: "Expand globe" }).click();
  await expect(page.getByRole("tablist")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("tablist")).toBeVisible();
});

test("the globe and directory fill the workspace even with an old layout", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("wmg.workspace.v1",
    JSON.stringify({ split: 54, mobileSplit: 46, collapsed: false, timeline: 50 })));
  const requests: string[] = [];
  page.on("request", req => {
    if (new URL(req.url()).pathname === "/api/timeline") requests.push(req.url());
  });
  await page.goto(server.url + "/#timeline");
  await expect(page.getByRole("tabpanel").getByRole("table")).toBeVisible();
  for (const [width, height] of [[1920, 1080], [1279, 558], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await expect(page.getByRole("separator", { name: "Resize market globe" }))
      .toHaveAttribute("aria-valuenow", width < 768 ? "46" : "54");
    await expect(page.locator("#timeline, .timeline-splitter")).toHaveCount(0);
    await expect(page.getByText("Session timeline", { exact: true })).toHaveCount(0);
    await expect.poll(() => page.evaluate(() =>
      document.querySelector(".footbar")!.getBoundingClientRect().top -
      document.querySelector("#market-directory")!.getBoundingClientRect().bottom
    )).toBeLessThanOrEqual(13);
  }
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("wmg.workspace.v1")!)))
    .toEqual({ split: 54, mobileSplit: 46 });
});

test("market views, display preferences and resizable layout survive navigation", async ({ page }) => {
  await page.goto(server.url, { waitUntil: "domcontentloaded" });
  const panel = page.getByRole("tabpanel");
  await expect(panel.getByRole("table")).toBeVisible();
  const byName = panel.getByRole("button", { name: "Sort by Market" });
  await byName.click();
  await expect(panel.locator("th[aria-sort]")).toHaveAttribute("aria-sort","ascending");
  const first = await panel.locator("tbody th button").first().getAttribute("aria-label");
  await byName.click();
  await expect(panel.locator("th[aria-sort]")).toHaveAttribute("aria-sort","descending");
  await expect(panel.locator("tbody th button").first()).not.toHaveAttribute("aria-label",first!);
  await byName.click();
  await expect(panel.locator("th[aria-sort]")).toHaveCount(0);
  const search = page.getByRole("textbox", { name: "Search markets" });
  await search.fill("Tokelau");
  await expect(panel.getByText("No matching markets")).toBeVisible();
  await panel.getByRole("button", { name: "Filters", exact: true }).click();
  await page.getByLabel("Show untracked").check();
  await panel.getByRole("button", { name: "Tokelau" }).click();
  await expect(page).toHaveURL(/country=TKL/);
  await page.getByRole("tab", { name: "Movers" }).click();
  const movements = await panel.locator("tbody tr .day-change").allTextContents();
  expect(movements.length).toBeGreaterThan(1);
  const values = movements.map(value => Math.abs(parseFloat(value.replace("−", "-"))));
  expect(values).toEqual([...values].sort((a,b) => b - a));
  await page.getByRole("tab", { name: "Movers" }).press("ArrowLeft");
  await expect(page.getByRole("tab", { name: "Watchlist" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("button", { name: "Show live countries" }).click();
  await expect(panel.getByRole("button", { name: "Live", exact: true })).toHaveAttribute("aria-pressed", "true");

  const split = page.getByRole("separator", { name: "Resize market globe" });
  const bounds = (await split.boundingBox())!;
  const x = bounds.x + bounds.width / 2, y = bounds.y + bounds.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 70, y, { steps: 4 });
  await page.mouse.up();
  const splitValue = await split.getAttribute("aria-valuenow");
  expect(Number(splitValue)).toBeLessThan(58);
  await page.getByRole("button", {name: "Light theme"}).click();
  await page.getByRole("button", {name: "Display settings"}).click();
  await page.getByRole("button", {name: "Show index ticker"}).click();
  await page.getByRole("button", {name: "Blue/orange price colours"}).click();
  await page.keyboard.press("Escape");
  await page.reload({waitUntil: "domcontentloaded"});
  await expect(split).toHaveAttribute("aria-valuenow", splitValue!);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("html")).toHaveAttribute("data-palette", "accessible");
  await expect(page.getByLabel("Index ticker tape")).toHaveCount(0);
});

test("region navigation, label visibility and direct market search", async ({ page }) => {
  await page.goto(server.url);
  await expect(page.getByRole("button", { name: "3D globe" })).toHaveAttribute("aria-pressed", "true");
  const picker = page.getByRole("combobox", {name:"Explore a region"});
  await picker.selectOption("Europe");
  await expect(page.getByRole("tabpanel").getByRole("button", {name:"Germany",exact:true})).toBeVisible();
  await expect(page.getByRole("tabpanel").getByRole("button", {name:"India",exact:true})).toHaveCount(0);
  await picker.selectOption("");
  await expect(page.locator(".map-tags button:visible").first()).toBeVisible({timeout:20000});
  await page.getByRole("button", {name:"Layers",exact:true}).click();
  await page.getByRole("button", {name:"Index labels"}).click();
  await expect(page.locator(".map-tags")).toHaveCount(0);
  await page.getByRole("button", {name:"Close layers"}).click();
  await page.keyboard.press("Control+k");
  await page.getByRole("dialog").getByRole("textbox").fill("Nifty 50");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", {name:"Nifty 50",exact:true})).toBeVisible();
  await expect(page).toHaveURL(/market=ind/);
  await page.getByRole("button",{name:"Reset globe view"}).click();
  await expect(picker).toBeVisible();
  await expect(page.locator(".map-tags")).toHaveCount(0);
});
