import { AsyncLocalStorage } from "node:async_hooks";
import { setTimeout as delay } from "node:timers/promises";
import { createService, type Store } from "../core.ts";

const bucket = "loverizz-private";
const conflict = Symbol("conflict");
type Row = { key: string; value: unknown };

export function cloudService(base: string, key: string, transport: typeof fetch = fetch) {
  if (!base || !key) throw Error("Missing Supabase configuration");
  const snapshot = new AsyncLocalStorage<number>();
  async function request(path: string, init: RequestInit = {}) {
    const response = await transport(base + path, {
      ...init,
      redirect: "error",
      cache: "no-store",
      headers: {
        apikey: key,
        ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
        ...init.headers,
      },
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw Error("Supabase request failed (" + response.status + ")");
    }
    return response;
  }
  const post = (path: string, body: unknown, method = "POST") =>
    request(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const rows = async (filter: string) =>
    (await (
      await request("/rest/v1/loverizz_records?select=key,value&key=" + filter)
    ).json()) as Row[];
  const get = async (k: string) => (await rows("eq." + encodeURIComponent(k)))[0]?.value;
  const commit: Store["commit"] = async (puts, removals = []) => {
    const res = await post("/rest/v1/rpc/loverizz_commit", {
      expected: snapshot.getStore() ?? null,
      puts: Object.fromEntries(puts),
      removals,
    });
    if ((await res.json()) !== true) throw conflict;
  };
  const store: Store = {
    get,
    async list(prefix) {
      const all: Row[] = [];
      for (;;) {
        const page = await rows(
          "like." + encodeURIComponent(prefix) + "*&order=key.asc&limit=500&offset=" + all.length,
        );
        all.push(...page);
        if (page.length < 500) break;
      }
      return all.map(({ key, value }) => [key, value]);
    },
    put: (key, value) => commit([[key, value]]),
    del: (key) => commit([], [key]),
    commit,
    async exclusive(action) {
      for (let attempt = 0; attempt < 10; attempt++) {
        const revision = await get("revision");
        if (typeof revision !== "number") throw Error("Database setup incomplete");
        try {
          return await snapshot.run(revision, action);
        } catch (e) {
          if (e !== conflict) throw e;
        }
        await delay(20 + Math.random() * 50 * (attempt + 1));
      }
      throw Error("Database busy");
    },
    close: async () => {},
  };
  const storage = "/storage/v1/object";
  const object = (owner: string, id: string) => "/" + bucket + "/" + owner + "/" + id;
  const download = async (owner: string, id: string, start: number, end: number) => {
    const r = await request(storage + "/authenticated" + object(owner, id), {
      headers: { Range: "bytes=" + start + "-" + end },
    });
    if (
      !r.body ||
      (r.status !== 206 && (start !== 0 || Number(r.headers.get("content-length")) > end + 1))
    ) {
      await r.body?.cancel();
      throw Error("Invalid storage range");
    }
    return r;
  };
  return createService(store, {
    async read(owner, id, start, end) {
      return (await download(owner, id, start, end)).body!;
    },
    async remove(owner, id) {
      await post(storage + "/" + bucket, { prefixes: [owner + "/" + id] }, "DELETE");
    },
    direct: {
      async sign(owner, id) {
        const path = storage + "/upload/sign" + object(owner, id);
        const data = await (await post(path, {})).json();
        const token = new URL(data.url, base).searchParams.get("token");
        if (!token) throw Error("Upload authorization failed");
        return base + path + "?token=" + encodeURIComponent(token);
      },
      async inspect(owner, id) {
        const r = await download(owner, id, 0, 65535);
        const size = Number(
          r.headers.get("content-range")?.split("/")[1] ?? r.headers.get("content-length"),
        );
        return { data: Buffer.from(await r.arrayBuffer()), size };
      },
    },
  });
}

let service: ReturnType<typeof cloudService> | undefined;
export async function cloudFetch(request: Request) {
  const base = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_SECRET_KEY"];
  if (!base || !key)
    return Response.json({ error: "Gift storage is not configured." }, { status: 503 });
  service ??= cloudService(base, key);
  const ip = request.headers.get("x-vercel-forwarded-for")?.split(",")[0] || "unknown";
  return service.fetch(request, ip);
}
