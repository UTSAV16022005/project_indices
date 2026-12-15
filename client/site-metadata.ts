import type { Plugin } from "vite";

type Page = { title: string; summary: string; hidden?: boolean };

const routes: Record<string, Page> = {
  "/": {
    title: "MarketAtlas · Global stock markets and exchange hours",
    summary: "Explore stock indices on an interactive globe. Compare market returns, see which exchanges are open and check when each price was last updated.",
  },
  "/heatmap": {
    title: "Stock market heatmap · MarketAtlas",
    summary: "Compare index gains and losses by region or trading session, from daily moves to year-to-date returns.",
  },
  "/screener": {
    title: "Global index screener · MarketAtlas",
    summary: "Filter stock indices by country, region, trading status and daily move. Trace market trends through interactive diagrams or export the results.",
  },
  "/compare": {
    title: "Compare stock indices · MarketAtlas",
    summary: "Compare up to five indices on a common scale, inspect daily prices and see how closely returns move together.",
  },
  "/calendar": {
    title: "Stock market holiday calendar · MarketAtlas",
    summary: "Check exchange holidays and early closing days by region or market and export trading dates to your calendar.",
  },
  "/hours": {
    title: "World stock exchange hours · MarketAtlas",
    summary: "See local exchange clocks, trading hours, lunch breaks and the time until the next opening or close.",
  },
  "/status": {
    title: "Market data status · MarketAtlas",
    summary: "Check price availability, provider health, the date of each quote and whether prices are delayed, closing or stale.",
  },
  "/privacy-and-data/": {
    title: "Privacy and data · MarketAtlas",
    summary: "Learn where MarketAtlas gets market prices and schedules, how to interpret quote times and what your browser stores.",
  },
  "/watchlist": { title: "Watchlist · MarketAtlas", summary: "Organise your saved indices on this device.", hidden: true },
  "/settings": { title: "Settings · MarketAtlas", summary: "Choose your display preferences on this device.", hidden: true },
  "/404": { title: "Page unavailable · MarketAtlas", summary: "Return to the world markets globe.", hidden: true },
};

export function siteMetadata(publicOrigin?: string): Plugin {
  const base = new URL(publicOrigin || "https://marketatlas.online");
  if (!["http:", "https:"].includes(base.protocol) || base.username || base.password ||
      base.pathname !== "/" || base.search || base.hash) {
    throw Error("PUBLIC_ORIGIN must be an HTTP(S) origin without credentials, path or query.");
  }
  const origin = base.origin;
  const indexed = Object.keys(routes).filter(path => !routes[path].hidden);
  // These strings come exclusively from the build configuration, never the request.
  function head(path: string) {
    const {title, summary, hidden} = routes[path];
    const url = origin + path;
    const image = origin + "/og.jpg";
    const alt = "MarketAtlas globe and directory of global stock indices";
    const schema = JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite",
      name: "MarketAtlas", url, description: summary });
    return [
      '<title>' + title + '</title>',
      ...(path === "/" ? [
        '<link rel="preload" href="/maps/110m.json" as="fetch" crossorigin media="(max-width: 720px)">',
        '<link rel="preload" href="/maps/50m.json" as="fetch" crossorigin media="not all and (max-width: 720px)">',
      ] : []),
      '<meta name="description" content="' + summary + '">',
      hidden ? '<meta name="robots" content="noindex,follow">' : '<link rel="canonical" href="' + url + '">',
      '<meta property="og:type" content="website">',
      '<meta property="og:site_name" content="MarketAtlas">',
      '<meta property="og:url" content="' + url + '">',
      '<meta property="og:title" content="' + title + '">',
      '<meta property="og:description" content="' + summary + '">',
      '<meta property="og:image" content="' + image + '">',
      '<meta property="og:image:width" content="1200">',
      '<meta property="og:image:height" content="630">',
      '<meta property="og:image:alt" content="' + alt + '">',
      '<meta name="twitter:card" content="summary_large_image">',
      '<meta name="twitter:title" content="' + title + '">',
      '<meta name="twitter:description" content="' + summary + '">',
      '<meta name="twitter:image" content="' + image + '">',
      '<meta name="twitter:image:alt" content="' + alt + '">',
      ...(path === "/" ? ['<script type="application/ld+json">' + schema + '</script>'] : []),
    ].join("\n  ");
  }
  return {
    name: "marketatlas-pages",
    transformIndexHtml: { order: "post", handler(html, ctx) {
      const path = ctx.path.includes("privacy-and-data") ? "/privacy-and-data/" : "/";
      return html.replace("<!--site-head-->", head(path));
    }},
    generateBundle: { order: "post", handler(_, bundle) {
      const index = bundle["index.html"];
      if (index?.type !== "asset" || typeof index.source !== "string" || !index.source.includes(head("/")))
        throw Error("Missing MarketAtlas entry document");
      for (const path of Object.keys(routes)) {
        if (path.endsWith("/")) continue;
        this.emitFile({ type: "asset", fileName: path.slice(1) + ".html", source: index.source.replace(head("/"), head(path)) });
      }
      this.emitFile({ type: "asset", fileName: "robots.txt", source:
        "User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: " + origin + "/sitemap.xml\n" });
      this.emitFile({ type: "asset", fileName: "sitemap.xml", source: [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...indexed.map(path => "  <url><loc>" + origin + path + "</loc></url>"),
        "</urlset>\n",
      ].join("\n") });
    }},
  };
}
