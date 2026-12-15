import { expect, test } from "@playwright/test";
import { startDemo } from "../server/tests/demo-server";

let server: Awaited<ReturnType<typeof startDemo>>;
test.beforeAll(async () => { server = await startDemo(); });
test.afterAll(async () => { await server?.stop(); });

test("old login links open the market directly and lists and settings persist locally", async ({ page }, info) => {
  if (info.project.name === "canvas") await page.setViewportSize({ width: 390, height: 844 });
  const requests: string[] = [];
  page.on("request", req => {
    if (new URL(req.url()).pathname.startsWith("/api/account")) requests.push(req.url());
  });
  await page.goto(server.url + "/login/?market=jpn");
  await expect(page).toHaveURL(server.url + "/?market=jpn");
  await expect(page.getByText(/sign in|create account/i)).toHaveCount(0);
  await page.getByRole("button", {name:"Save to watchlist"}).click();
  await expect(page.getByRole("button", { name:"Saved to watchlist" })).toHaveAttribute("aria-pressed", "true");
  await page.goto(server.url + "/watchlist");
  await expect(page.getByRole("link", {name:"Nikkei 225",exact:true})).toBeVisible();
  await page.getByLabel("New list name").fill("Regional desk");
  await page.getByRole("button", {name:"Create list"}).click();
  await page.getByLabel("Add index").selectOption("ind");
  await expect(page.locator("tbody tr")).toContainText("India");
  await page.goto(server.url + "/settings");
  await page.getByLabel("Number format").selectOption("en-IN");
  await expect(page.getByRole("status").filter({hasText:"Saved on this device."})).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Number format")).toHaveValue("en-IN");
  await page.goto(server.url + "/watchlist");
  await page.getByRole("combobox", {name:"Watchlist", exact:true}).selectOption({label:"Regional desk"});
  await expect(page.locator("tbody tr")).toContainText("India");
  expect(requests).toEqual([]);
  expect((await page.request.get(server.url + "/api/account/session")).status()).toBe(404);
  expect((await page.request.post(server.url + "/api/account/login")).status()).toBe(404);
  expect((await page.context().cookies()).some(c => c.name === "wmg_session")).toBe(false);
});
