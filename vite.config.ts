import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { middleware } from "./backend/http";
export default defineConfig({
  nitro: {
    preset:
      process.argv.includes("vercel") || process.env["VERCEL"] === "1"
        ? "vercel"
        : "node-middleware",
  },
  tanstackStart: { server: { entry: "server" } },
  vite: {
    server: {
      fs: {
        deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.gift-data/**", "**/*.local.zip"],
      },
      watch: { ignored: ["**/.gift-data/**"] },
    },
    plugins: [
      {
        name: "gift-api",
        configureServer(server) {
          server.middlewares.use(middleware);
        },
        configurePreviewServer(server) {
          server.middlewares.use(middleware);
        },
      },
    ],
  },
});
