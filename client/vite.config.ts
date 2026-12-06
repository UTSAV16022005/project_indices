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
        transformIndexHtml: { order: "pre", handler: html => html.replaceAll("__PUBLIC_ORIGIN__", origin?.origin ?? "") },
      },
    ],
    server: {
      host: "127.0.0.1",
      proxy: {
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
