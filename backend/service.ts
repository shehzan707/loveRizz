import { Level } from "level";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { join } from "node:path";
import { createService, type Store } from "./core.ts";
export function service(dir: string, admin = () => process.env["GIFT_ADMIN_ID"]) {
  const db = new Level<string, unknown>(join(dir, "records"), { valueEncoding: "json" });
  const ready = mkdir(join(dir, "media"), { recursive: true });
  // Serialize short read/modify/write operations on this single-process store.
  let tail = Promise.resolve();
  function exclusive<T>(action: () => Promise<T>) {
    const run = tail.then(action);
    tail = run.then(
      () => {},
      () => {},
    );
    return run;
  }

  const store: Store = {
    get: (key) => db.get(key),
    list: (prefix) => db.iterator({ gte: prefix, lt: prefix + "\uffff" }).all(),
    put: (key, value) => db.put(key, value),
    del: (key) => db.del(key),
    commit: (puts, deletes = []) =>
      db.batch([
        ...puts.map(([key, value]) => ({ type: "put" as const, key, value })),
        ...deletes.map((key) => ({ type: "del" as const, key })),
      ]),
    close: () => db.close(),
    exclusive,
  };
  return createService(store, {
    admin,
    ready,
    remove: async (_owner, id) => {
      await unlink(join(dir, "media", id)).catch((e) => {
        if (e.code !== "ENOENT") throw e;
      });
    },
    read: async (_owner, id, start, end) =>
      Readable.toWeb(
        createReadStream(join(dir, "media", id), { start, end }),
      ) as ReadableStream<Uint8Array>,
    write: async (id, data) => writeFile(join(dir, "media", id), data, { flag: "wx", mode: 0o600 }),
  });
}
