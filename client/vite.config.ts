import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, "..", "");
  const publicOrigin = process.env.PUBLIC_ORIGIN || env.PUBLIC_ORIGIN;
  const origin = publicOrigin ? new URL(publicOrigin) : undefined;
  if (origin && !["http:", "https:"].includes(origin.protocol))
    throw new Error("PUBLIC_ORIGIN must be an HTTP(S) URL");
  return {
    plugins: [
      react(),
      tailwind(),
      {
        name: "public-origin",
        // Run after Vite resolves HTML assets so a relative canonical "/" stays a URL.
        transformIndexHtml: { order: "post", handler: html => html.replaceAll("https://build-origin.invalid", origin?.origin ?? "") },
      },
    ],
    server: {
      host: "127.0.0.1",
      proxy: {
        "/login": { target: "http://127.0.0.1:" + (process.env.PORT || env.PORT || 4100), changeOrigin: true },
        "/api": {
          target: "http://127.0.0.1:" + (process.env.PORT || env.PORT || 4100),
          changeOrigin: true,
        },
      },
    },
    build: {
      rollupOptions: {
        input: { overview: "index.html", privacy: "privacy-and-data/index.html" },
        output: {
          manualChunks(id) {
            if (id.includes("/node_modules/three/")) return "three";
          },
        },
      },
      chunkSizeWarningLimit: 1100,
    },
  };
});
