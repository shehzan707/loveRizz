import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { handler } from "./production.mjs";

import { qrDesign } from "../src/lib/qr.ts";

test("production routes, two independent customer gifts and protected media", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "loverizz-test-"));
  process.env.GIFT_DATA = dir;
  delete process.env.GIFT_ORIGIN;
  delete process.env.GIFT_ADMIN_ID;
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const origin = "http://127.0.0.1:" + server.address().port;
  t.after(async () => {
    server.close();
    await globalThis.giftStore?.close();
    await rm(dir, { recursive: true });
  });
  async function call(path, cookie = "", body = undefined, status = 200, headers = {}) {
    const raw = Buffer.isBuffer(body);
    const r = await fetch(origin + "/api/" + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        cookie,
        origin,
        "Content-Type": raw ? "application/octet-stream" : "application/json",
        ...headers,
      },
      body: raw ? body : JSON.stringify(body),
    });
    const data =
      path.startsWith("file/") && r.ok ? Buffer.from(await r.arrayBuffer()) : await r.json();
    assert.equal(r.status, status, path + " " + r.status + " " + (data.error || ""));
    return { cookie: r.headers.get("set-cookie")?.split(";")[0], data };
  }
  for (const path of [
    "/",
    "/demo",
    "/dashboard",
    "/admin",
    "/create",
    "/gift/example",
    "/tulips.webp",
    "/gift.webp",
  ]) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200, path);
    if (path.endsWith(".webp")) assert.match(response.headers.get("content-type"), /image\/webp/);
  }
  const pw = randomBytes(18).toString("hex");
  const a = await call("register", "", { email: "a@example.org", password: pw });
  const b = await call("register", "", { email: "b@example.org", password: pw });
  const A = a.cookie,
    B = b.cookie;
  await call("admin", A, undefined, 403);
  await call("admin", B, undefined, 403);
  await call("new", A, {}, 403, { origin: "https://example.org" });
  const first = (await call("new", A, { occasion: "Birthday" })).data;
  const second = (await call("new", B, { occasion: "Romance" })).data;
  const x = first.id,
    y = second.id;
  assert.notEqual(x, y);
  assert.equal((await call("gifts", B)).data.length, 1);
  await call("open/" + x, "", undefined, 404);
  await call("edit/" + x, B, undefined, 404);
  await call("archive/" + y, A, {}, 404);
  const jpg = await readFile("public/memory0.webp"),
    song = await readFile("public/demo.wav");
  const photo = (await call("upload", A, jpg)).data.id;
  const music = (await call("upload", A, song)).data.id;
  await call("upload", A, Buffer.from("invalid upload"), 400);
  const one = {
    ...first.gift,
    to: "One",
    from: "Sender A",
    letter: "private A",
    photos: [{ id: photo }],
    music,
    consent: true,
  };
  const two = { ...second.gift, to: "Two", from: "Sender B", letter: "private B" };
  await call("publish/" + y, B, { gift: { ...two, music, consent: true }, pin: "3096" }, 400);
  await call("publish/" + x, A, { gift: one, pin: "8204" });
  await call("publish/" + y, B, { gift: two, pin: "3096" });
  for (const id of [x, y]) {
    const link = origin + "/gift/" + id;
    for (const style of [true, false]) {
      const qr = qrDesign(link, style);
      assert.equal(qr.decoded, link);
      assert.equal(qr.mode, style ? 1 : 0);
    }
  }
  const front = (await call("open/" + x)).data;
  assert.equal(front.opening, "For you, One");
  for (const hidden of ["letter", "pin", "photos", "music", "from", "video"])
    assert.ok(!(hidden in front));
  const file = "file/" + photo + "?gift=" + x;
  await call(file, "", undefined, 404);
  await call("file/" + music, B, undefined, 404);
  await call("unlock/" + x, "", { pin: "3096" }, 401);
  const unlocked = await call("unlock/" + x, "", { pin: "8204" });
  assert.equal(unlocked.data.letter, one.letter);
  assert.ok(!("title" in unlocked.data));
  assert.ok(!("musicName" in unlocked.data));
  assert.deepEqual((await call(file, unlocked.cookie)).data, jpg);
  assert.deepEqual(
    (
      await call("file/" + music + "?gift=" + x, unlocked.cookie, undefined, 206, {
        range: "bytes=0-19",
      })
    ).data,
    song.subarray(0, 20),
  );
  const other = await call("unlock/" + y, "", { pin: "3096" });
  assert.equal(other.data.letter, two.letter);
  await call(file, other.cookie, undefined, 404);
  await call("save/" + x, A, { gift: { ...one, to: "Edit" } });
  assert.equal((await call("open/" + x)).data.opening, front.opening);
  assert.equal((await call("publish/" + x, A, { gift: { ...one, to: "Edit" } })).data.id, x);
  assert.equal((await call("open/" + x)).data.opening, "For you, Edit");
  assert.equal((await call("open/" + y)).data.opening, "For you, Two");
  await call(file, unlocked.cookie, undefined, 404);
  const fresh = await call("unlock/" + x, "", { pin: "8204" });
  await call("unpublish/" + x, A, {});
  await call("open/" + x, "", undefined, 404);
  await call(file, fresh.cookie, undefined, 404);
  for (let i = 0; i < 9; i++) await call("unlock/" + y, "", { pin: "0000" }, i < 8 ? 401 : 429);
  process.env.GIFT_ADMIN_ID = a.data.id;
  const admin = await call("admin", A);
  assert.equal(admin.data.accounts.length, 2);
  assert.ok(!JSON.stringify(admin.data).includes("private B"));
  await call("admin/" + b.data.id, A, {});
  await call("open/" + y, "", undefined, 404);
  await call("admin/" + b.data.id, A, {});
  await call("open/" + y);
  await call("recover", "", { email: b.data.email, password: pw, code: b.data.recovery });
  await call("gifts", B, undefined, 401);
});
