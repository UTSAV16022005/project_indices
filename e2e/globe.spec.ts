import { test, expect } from "@playwright/test";
import { startDemo } from "../server/tests/demo-server";

let server: Awaited<ReturnType<typeof startDemo>>;
test.beforeAll(async () => { server = await startDemo(); });
test.afterAll(async () => { await server?.stop(); });

test("globe, directory selection and a fresh market deep link", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto(server.url, { waitUntil: "domcontentloaded" });
  const canvas = page.locator(".map-host canvas");
  await expect(canvas).toBeVisible({ timeout: 45_000 });
  await expect(page.locator(".map-message")).toHaveCount(0, { timeout: 45_000 });
  expect(await canvas.evaluate(node => !!(node as HTMLCanvasElement).getContext("2d"))).toBe(info.project.name === "canvas");
  await page.getByRole("button", { name: "Show all countries" }).click();
  await page.locator(".country-row").filter({ has: page.getByText("United States", { exact: true }) }).click();
  await expect(page.getByRole("heading", { name: "S&P 500", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/[?&]market=usa(?:&|$)/);
  await page.goto(server.url + "/?market=jpn", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("heading", { name: "Nikkei 225", exact: true })).toBeVisible();
  await expect(page).toHaveTitle(/Nikkei 225/);
  await page.getByRole("link", { name: "Privacy and data" }).click();
  await expect(page.getByRole("heading", { name: "Privacy and data" })).toBeVisible();
  expect(errors).toEqual([]);
});
