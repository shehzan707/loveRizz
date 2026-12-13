import { middleware } from "./http.ts";
import { middleware as app } from "../.output/server/index.mjs";
import { readdirSync, createReadStream } from "node:fs";
import { extname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../.output/public/", import.meta.url));
const publicFiles = new Map(
  readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => {
      const path = join(f.parentPath, f.name);
      return ["/" + path.slice(root.length).split(sep).join("/"), path];
    }),
);
const mime = {
  ".css": "text/css",
  ".js": "text/javascript",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".wav": "audio/wav",
  ".ico": "image/x-icon",
  ".txt": "text/plain",
};
export function handler(req, res) {
  const file = publicFiles.get(req.url.split("?")[0]);
  if (file) {
    res.setHeader("Content-Type", mime[extname(file)] || "application/octet-stream");
    res.setHeader(
      "Cache-Control",
      req.url.startsWith("/assets/")
        ? "public, max-age=31536000, immutable"
        : "public, max-age=3600",
    );
    createReadStream(file)
      .on("error", () => res.destroy())
      .pipe(res);
    return;
  }
  middleware(req, res, () => app(req, res));
}
