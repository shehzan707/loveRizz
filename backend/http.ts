import type { IncomingMessage, ServerResponse } from "node:http";
import { Readable } from "node:stream";
import { resolve } from "node:path";
import { service } from "./service.ts";

const runtime = globalThis as typeof globalThis & { giftStore?: ReturnType<typeof service> };
export function middleware(req: IncomingMessage, res: ServerResponse, next: () => void) {
  if (!req.url?.startsWith("/api/")) return next();
  if (!["GET", "POST", "HEAD"].includes(req.method || "")) {
    res.writeHead(405);
    res.end();
    return;
  }
  const origin = process.env["GIFT_ORIGIN"] || "http://" + req.headers.host;
  const store = (runtime.giftStore ??= service(resolve(process.env["GIFT_DATA"] || ".gift-data")));
  const init: RequestInit & { duplex: "half" } = {
    method: req.method === "POST" ? "POST" : "GET",
    headers: req.headers as HeadersInit,
    duplex: "half",
  };
  if (req.method === "POST") init.body = Readable.toWeb(req) as ReadableStream<Uint8Array>;
  let request: Request;
  try {
    request = new Request(origin + req.url, init);
  } catch {
    res.writeHead(400);
    res.end();
    return;
  }
  void store
    .fetch(request, req.socket.remoteAddress)
    .then(async (response) => {
      res.writeHead(response.status, Object.fromEntries(response.headers));
      if (req.method === "HEAD") {
        void response.body?.cancel();
        res.end();
        return;
      }
      if (!response.body) {
        res.end();
        return;
      }
      const source = Readable.fromWeb(response.body as import("node:stream/web").ReadableStream);
      res.on("close", () => source.destroy());
      source.on("error", () => res.destroy()).pipe(res);
    })
    .catch(() => {
      res.statusCode = 500;
      res.end();
    });
}
