import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  clearScreen: false,
  server: {
    port: 1420,
    strictPort: true,
    host: host || "127.0.0.1",
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 1421,
        }
      : undefined,
    watch: {
      ignored: ["**/src-tauri/**"],
    },
    proxy: {
      "/api/4cdn": {
        target: "https://a.4cdn.org",
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/4cdn/, ""),
      },
      "/api/4media": {
        target: "https://i.4cdn.org",
        changeOrigin: true,
        headers: {
          Referer: "https://boards.4chan.org/",
        },
        rewrite: (path) => path.replace(/^\/api\/4media/, ""),
      },
    },
  },
});
