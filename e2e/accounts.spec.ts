import { expect, test } from "@playwright/test";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { startDemo } from "../server/tests/demo-server";

let db: MongoMemoryServer;
let server: Awaited<ReturnType<typeof startDemo>>;
test.beforeAll(async ({}, info) => {
  info.setTimeout(300_000);
  db = await MongoMemoryServer.create();
  server = await startDemo({ MONGODB_URI: db.getUri(), MONGODB_DB: "test_accounts" });
});
test.afterAll(async () => { await server?.stop(); await db?.stop(); });

test("create an account, save a market, sign out and recover the watchlist on sign-in", async ({ page }, info) => {
  if (info.project.name === "canvas") await page.setViewportSize({ width: 390, height: 844 });
  const login = server.url + "/login/", email = "reader@example.com", password = "a-long-test-password";
  await page.goto(login + "?market=jpn");
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: ".tmp/login-" + info.project.name + ".png" });
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account", exact: true }).click();
  await expect(page).toHaveURL(/market=jpn$/);
  await page.getByRole("button", { name: "Save to watchlist" }).click();
  await expect(page.getByRole("button", { name: "Saved to watchlist" })).toHaveAttribute("aria-pressed", "true");
  const cookie = (await page.context().cookies()).find(c => c.name === "wmg_session")!;
  expect(cookie.httpOnly).toBe(true);
  await page.goto(login);
  await expect(page.getByRole("link", { name: /Nikkei 225/ })).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByRole("heading", { name: "Welcome back." })).toBeVisible();
  const revoked = await page.request.get(server.url + "/api/account/session", { headers: { cookie: cookie.name + "=" + cookie.value } });
  expect((await revoked.json()).user).toBeNull();
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("incorrect-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("incorrect");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(server.url + "/");
  await page.getByRole("link", { name: "My account" }).click();
  await page.getByRole("link", { name: /Nikkei 225/ }).click();
  await page.getByRole("button", { name: "Saved to watchlist" }).click();
  await expect(page.getByRole("button", { name: "Save to watchlist" })).toBeVisible();
  await page.goto(login);
  await expect(page.getByText("Your saved markets will appear here.", { exact: false })).toBeVisible();
});
