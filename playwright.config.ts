import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  outputDir: ".tmp/playwright-results",
  workers: 1,
  timeout: 90_000,
  use: { viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" },
  projects: [
    { name: "webgl", use: { launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] } } },
    { name: "canvas", use: { launchOptions: { args: ["--disable-webgl"] } } },
  ],
});
