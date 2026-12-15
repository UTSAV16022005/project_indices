import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { startDemo } from "../server/tests/demo-server";

// Use an isolated feed and browser profile. Never capture account data.
const output = "docs/screenshots/after";
const pages = {
  globe: ".map-host canvas",
  heatmap: ".heat-tile",
  screener: ".ribbons .ribbon",
  hours: "tbody tr",
};
const sizes = [[1440, 900], [1920, 1080], [390, 844]];
await mkdir(output, { recursive: true });
const demo = await startDemo();
let browser;
try {
  browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  for (const [width, height] of sizes) {
    for (const theme of ["dark", "light"]) {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
      await page.addInitScript(light => localStorage.setItem("wmg.light", String(light)), theme === "light");
      for (const [name, ready] of Object.entries(pages)) {
        await page.goto(demo.url + "/" + (name === "globe" ? "" : name));
        await page.locator(ready).first().waitFor();
        if (name === "globe") await page.locator(".map-message").waitFor({ state: "hidden" });
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all([...document.images].map(image => image.decode()));
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          if (document.documentElement.scrollWidth > innerWidth) throw Error("Page overflows horizontally");
        });
        const path = output + "/" + name + "-" + width + "x" + height + "-" + theme + ".png";
        await page.screenshot({ path });
        console.log(path);
      }
      await page.close();
    }
  }
} finally {
  await browser?.close();
  await demo.stop();
}
