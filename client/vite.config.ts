import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { siteMetadata } from "./site-metadata";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, "..", "");
  const publicOrigin = process.env.PUBLIC_ORIGIN || env.PUBLIC_ORIGIN || process.env.RENDER_EXTERNAL_URL;
  return {
    plugins: [
      react(),
      tailwind(),
      siteMetadata(publicOrigin),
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
