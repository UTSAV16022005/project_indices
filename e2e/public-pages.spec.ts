import { test, expect } from "@playwright/test";
import { startDemo } from "../server/tests/demo-server";

test("MarketAtlas serves canonical pages and a sitemap before React runs", async ({ request }) => {
  const server = await startDemo({ RENDER_EXTERNAL_HOSTNAME: "preview.onrender.com" });
  try {
    const read = (path: string) => request.get(server.url + path);
    const preview = await request.get(server.url + "/", { headers: { Host: "preview.onrender.com" } });
    expect(preview.headers()["x-robots-tag"]).toBe("noindex");
    const health = await read("/healthz");
    expect(health.status()).toBe(200);
    expect(await health.json()).toEqual({ ready: true });
    const xml = await read("/sitemap.xml");
    expect(xml.headers()["content-type"]).toContain("xml");
    const pages = [...(await xml.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]));
    const origin = pages[0].origin;
    expect(pages.map(p => p.pathname)).toEqual([
      "/", "/heatmap", "/screener", "/compare", "/calendar", "/hours", "/status", "/privacy-and-data/",
    ]);
    const robots = await (await read("/robots.txt")).text();
    expect(robots).toContain("Sitemap: " + origin + "/sitemap.xml");
    const titles = new Set();
    for (const url of pages) {
      expect(url.origin).toBe(origin);
      const response = await read(url.pathname + "?source=test");
      expect(response.status()).toBe(200);
      expect(response.headers()["x-robots-tag"]).toBeUndefined();
      const html = await response.text();
      expect(html.includes('href="/maps/50m.json"')).toBe(url.pathname === "/");
      expect(html.includes('href="/maps/110m.json"')).toBe(url.pathname === "/");
      expect(html).toContain('<link rel="canonical" href="' + url.href + '">');
      expect(html).toContain('<meta property="og:url" content="' + url.href + '">');
      expect(html).toContain('content="' + origin + '/og.jpg"');
      const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
      expect(title).toContain("MarketAtlas");
      titles.add(title);
    }
    expect(titles.size).toBe(pages.length);
    for (const path of ["/watchlist", "/settings", "/missing-page"]) {
      const response = await read(path);
      expect(response.status()).toBe(path === "/missing-page" ? 404 : 200);
      expect(await response.text()).toContain('name="robots" content="noindex,follow"');
    }
    expect((await read("/og.jpg")).headers()["content-type"]).toContain("image/jpeg");
  } finally {
    await server.stop();
  }
});
