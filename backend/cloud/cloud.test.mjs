import { test } from "node:test";
import { randomBytes, createHash } from "node:crypto";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { cloudService } from "./index.ts";

// Model PostgREST optimistic commits across separate function instances.
function fixture() {
  const records = new Map([["revision", 0]]);
  const media = new Map();
  const origin = "https://example.org";
  const storage = "https://storage.example.org";
  const transport = async (input, init) => {
    const url = new URL(input);
    assert.equal(url.origin, storage);
    assert.equal(init.headers.apikey, "test-only");
    if (url.pathname.endsWith("/loverizz_records")) {
      const filter = url.searchParams.get("key");
      const rows = [...records].filter(([key]) =>
        filter.startsWith("eq.") ? key === filter.slice(3) : key.startsWith(filter.slice(5, -1)),
      );
      return Response.json(rows.map(([key, value]) => ({ key, value })));
    }
    if (url.pathname.endsWith("/loverizz_commit")) {
      const { expected, puts, removals } = JSON.parse(init.body);
      if (expected !== null && expected !== records.get("revision")) return Response.json(false);
      removals.forEach((k) => records.delete(k));
      Object.entries(puts).forEach(([k, v]) => records.set(k, v));
      records.set("revision", records.get("revision") + 1);
      return Response.json(true);
    }
    if (url.pathname.includes("/upload/sign/"))
      return Response.json({ url: url.pathname + "?token=example" });
    const data = media.get(url.pathname.split("/").pop());
    if (!data) return new Response(null, { status: 404 });
    const [start, end] = init.headers.Range.slice(6).split("-").map(Number);
    const part = data.subarray(start, end + 1);
    return new Response(part, {
      status: 206,
      headers: {
        "content-range": "bytes " + start + "-" + (start + part.length - 1) + "/" + data.length,
      },
    });
  };
  const seed = (until) => {
    const invite = randomBytes(32).toString("hex");
    const id = invite.slice(0, 32);
    records.set("invite:" + id, {
      id,
      owner: true,
      hash: createHash("sha256").update(invite).digest("hex"),
      until,
    });
    return invite;
  };
  async function call(path, cookie = "", body, status = 200, headers = {}) {
    const service = cloudService(storage, "test-only", transport);
    const response = await service.fetch(
      new Request(origin + "/api/" + path, {
        method: body === undefined ? "GET" : "POST",
        headers: { origin, cookie, "Content-Type": "application/json", ...headers },
        body: JSON.stringify(body),
      }),
    );
    const data =
      path.startsWith("file/") && response.ok
        ? Buffer.from(await response.arrayBuffer())
        : await response.json();
    if (status) assert.equal(response.status, status, path + " " + (data?.error || ""));
    return {
      data,
      status: response.status,
      cookie: response.headers.get("set-cookie")?.split(";")[0],
    };
  }
  return { call, seed, media, records };
}
test("private setup, one-use invites, storage and redeployment", async () => {
  const { call, seed, media, records } = fixture();
  const password = randomBytes(18).toString("hex");
  const register = (name, invite, status) =>
    call("register", "", { email: name + "@example.org", password, invite }, status);
  await register("noinvite", "", 403);
  await register("expired", seed(Date.now() - 1), 403);
  const setup = seed(Date.now() + 60000);
  const owner = await register("owner", setup);
  assert.equal(owner.data.admin, true);
  await register("again", setup, 403);
  const invite = async () => (await call("invites", owner.cookie, {})).data.secret;
  const revoked = await invite();
  const listed = (await call("invites", owner.cookie)).data;
  assert.equal(listed.length, 1);
  assert.equal(listed[0].hash, undefined);
  await call("revoke/" + revoked.slice(0, 32), owner.cookie, {});
  await register("revoked", revoked, 403);
  const secret = await invite();
  const attempts = await Promise.all(["one", "two"].map((name) => register(name, secret, 0)));
  assert.deepEqual(attempts.map((r) => r.status).sort(), [200, 403]);
  const member = attempts.find((r) => r.status === 200);
  assert.equal(member.data.admin, false);
  await call("admin", member.cookie, undefined, 403);
  await call("invites", member.cookie, {}, 403);
  await call("prepare", "", { size: 100 }, 401);
  await call("prepare", member.cookie, { size: 51 * 1024 * 1024 }, 400);
  const upload = async (file) => {
    const data = await readFile(file);
    const r = await call("prepare", member.cookie, { size: data.length });
    assert.match(r.data.url, /\/upload\/sign\/loverizz-private\//);
    const id = r.data.id;
    media.set(id, data);
    await call("complete/" + id, owner.cookie, {}, 400);
    await call("complete/" + id, member.cookie, {});
    return id;
  };
  const music = await upload("public/demo.wav");
  const photo = await upload("public/memory0.webp");
  const {
    data: { gift, id },
  } = await call("new", member.cookie, { occasion: "Birthday" });
  await call("edit/" + id, owner.cookie, undefined, 404);
  await call("publish/" + id, member.cookie, {
    gift: {
      ...gift,
      to: "A",
      from: "B",
      letter: "Hello",
      music,
      photos: [{ id: photo }],
      consent: true,
    },
    pin: "0420",
  });
  const file = "file/" + music + "?gift=" + id;
  await call(file, "", undefined, 404);
  await call("unlock/" + id, "", { pin: "0421" }, 401);
  const access = await call("unlock/" + id, "", { pin: "0420" });
  assert.equal(access.data.letter, "Hello");
  assert.deepEqual(
    (await call(file, access.cookie, undefined, 206, { range: "bytes=0-9" })).data,
    media.get(music).subarray(0, 10),
  );
  await call("unpublish/" + id, member.cookie, {});
  await call(file, access.cookie, undefined, 404);
  assert.equal(JSON.stringify([...records]).includes(secret), false);
});
