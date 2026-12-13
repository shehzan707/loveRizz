import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { fileTypeFromBuffer } from "file-type";
import { z } from "zod";
import { schema, assets, cover, validate, type Gift, type RecordInfo } from "../src/lib/gifts.ts";

const token = () => randomBytes(16).toString("hex");
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
async function hash(value: string, salt = token()) {
  const key = await new Promise<Buffer>((resolve, reject) =>
    scrypt(value, salt, 64, { N: 32768, maxmem: 64 * 1024 * 1024 }, (err, b) =>
      err ? reject(err) : resolve(b),
    ),
  );
  return salt + ":" + key.toString("hex");
}
async function matches(value: string, saved: string) {
  return timingSafeEqual(Buffer.from(saved), Buffer.from(await hash(value, saved.split(":")[0])));
}
type Account = {
  id: string;
  email: string;
  created: number;
  suspended: boolean;
  password: string;
  recovery: string;
  version: string;
  owner?: boolean;
};
type Entry = RecordInfo & {
  owner: string;
  pin: string;
  livePin: string;
  live: Gift | null;
  revision: string;
};
type FileMeta = { owner: string; mime: string; size: number; created: number };
const limits = z.object({
  photos: z.number().int().min(1).max(20),
  storage: z.number().int().min(5).max(4096),
  gifts: z.number().int().min(1).max(500),
  themes: z.array(z.number().int().min(0).max(4)).min(1),
  contact: z.union([z.email(), z.literal("")]),
  music: z.boolean(),
  video: z.boolean(),
});
const initial = {
  photos: 20,
  storage: 500,
  gifts: 50,
  themes: [0, 1, 2, 3, 4],
  contact: "",
  music: true,
  video: true,
};
class Fault extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
function fail(status = 404, message = "This gift is unavailable."): never {
  throw new Fault(status, message);
}
function result(data: unknown, cookie = "") {
  return Response.json(data, {
    headers: { "cache-control": "private, no-store", ...(cookie ? { "set-cookie": cookie } : {}) },
  });
}
const MB = 1024 ** 2;
async function bytes(request: Request, max: number) {
  const reader = request.body?.getReader();
  if (!reader || Number(request.headers.get("content-length")) > max)
    fail(413, "Check the upload size.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      fail(413, "This upload is too large.");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

type Pair = [string, unknown];
export interface Store {
  get(key: string): Promise<unknown>;
  list(prefix: string): Promise<Pair[]>;
  put(key: string, value: unknown): Promise<void>;
  del(key: string): Promise<void>;
  commit(puts: Pair[], deletes?: string[]): Promise<void>;
  exclusive<T>(action: () => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
interface Media {
  ready?: Promise<unknown>;
  admin?: () => string | undefined;
  read(owner: string, id: string, start: number, end: number): Promise<ReadableStream<Uint8Array>>;
  remove(owner: string, id: string): Promise<void>;
  write?(id: string, bytes: Buffer): Promise<void>;
  direct?: {
    sign(owner: string, id: string): Promise<string>;
    inspect(owner: string, id: string): Promise<{ data: Buffer; size: number }>;
  };
}
type Invitation = { id: string; created: number; until: number; hash: string; owner?: boolean };
const week = 7 * 86400000;
export function createService(db: Store, media: Media) {
  const { exclusive } = db;
  const get = async <T>(key: string) => (await db.get(key)) as T | undefined;
  const list = async <T>(prefix: string) => (await db.list(prefix)) as [string, T][];
  const owned = async (owner: string) =>
    Promise.all(
      (await list<string>("owns:" + owner + ":")).map(
        async ([, id]) => (await get<Entry>("gift:" + id))!,
      ),
    );
  const files = (owner: string) => list<FileMeta>("file:" + owner + ":");
  const info = (e: Entry): RecordInfo => ({
    id: e.id,
    gift: e.gift,
    created: e.created,
    updated: e.updated,
    status: e.status,
    hasPin: !!e.pin,
    liveTo: e.live?.to || "",
    opens: e.opens,
  });
  async function rate(key: string, count: number) {
    await exclusive(async () => {
      const k = "rate:" + digest(key);
      let item = await get<{ until: number; n: number }>(k);
      if (!item || item.until < Date.now()) item = { until: Date.now() + 600000, n: 0 };
      if (item.n >= count) fail(429, "Too many attempts. Please wait ten minutes.");
      item.n++;
      await db.put(k, item);
    });
  }
  async function clean() {
    const now = Date.now();

    const deletes: string[] = [];
    const trash: Pair[] = [];
    for (const prefix of ["rate:", "session:", "invite:"])
      for (const [key, row] of await list<{ until: number }>(prefix))
        if (row.until <= now) deletes.push(key);
    const used = new Set(
      (await list<Entry>("gift:")).flatMap(([, e]) => [
        ...assets(e.gift),
        ...(e.live ? assets(e.live) : []),
      ]),
    );
    for (const prefix of ["file:", "pending:"]) {
      for (const [key, f] of await list<FileMeta>(prefix)) {
        const id = key.split(":")[2]!;
        if (!used.has(id) && f.created < now - (prefix === "file:" ? 86400000 : 3 * 3600000)) {
          deletes.push(key);
          trash.push(["trash:" + id, f.owner]);
        }
      }
    }
    if (deletes.length) await db.commit(trash, deletes);
  }
  async function cleanup() {
    await exclusive(clean);
    for (const [key, owner] of await list<string>("trash:")) {
      await media.remove(owner, key.slice(6));
      await db.del(key);
    }
  }
  let lastClean = 0;
  async function handle(req: Request, ip: string) {
    await media.ready;
    const url = new URL(req.url),
      path = url.pathname.slice(5),
      [action, id = ""] = path.split("/");
    const post = req.method === "POST";
    if (id && id !== "settings" && !/^[a-f0-9]{32}$/.test(id)) fail();
    if (!post && req.method !== "GET") fail(405, "Unsupported method.");
    if (
      post &&
      (req.headers.get("origin") !== url.origin ||
        !["application/json", "application/octet-stream"].includes(
          req.headers.get("content-type") || "",
        ))
    )
      fail(403, "Invalid request origin or type.");
    const cfg =
      (await get<typeof initial>("settings")) ||
      (media.direct ? { ...initial, storage: 100 } : initial);
    if (!post && path === "settings") return result({ ...cfg, inviteOnly: !!media.direct });
    const cookies = Object.fromEntries(
      (req.headers.get("cookie") || "").split(/;\s*/).map((x) => x.split("=")),
    );
    const cookie = (key: string, val: string, age: number) =>
      key +
      "=" +
      val +
      "; Path=/api; HttpOnly; SameSite=Lax; Max-Age=" +
      age +
      (url.protocol === "https:" ? "; Secure" : "");
    const issue = async (key: string, data: object, seconds: number) => {
      const t = token();
      await db.put("session:" + digest(t), { ...data, until: Date.now() + seconds * 1000 });
      return cookie(key, t, seconds);
    };
    const session = async (key: string) => {
      const item = await get<{ until: number; user?: string; gift?: string; version: string }>(
        "session:" + digest(cookies[key] || ""),
      );
      return item && item.until > Date.now() ? item : null;
    };
    const body =
      post && path !== "upload"
        ? z.record(z.string(), z.unknown()).parse(JSON.parse((await bytes(req, 160000)).toString()))
        : {};
    const str = (key: string) =>
      z
        .string()
        .max(300)
        .parse(body[key] ?? "");
    const isAdmin = (a: Account) => (media.direct ? a.owner === true : a.id === media.admin?.());
    const user = (a: Account) => ({ id: a.id, email: a.email, admin: isAdmin(a) });
    if (post && ["register", "login", "recover"].includes(path)) {
      const email = z.email().parse(str("email").trim().toLowerCase()),
        pw = str("password");
      await rate("auth:" + ip, 60);
      await rate("email:" + email, 12);
      const key = "email:" + digest(email);
      const uid = await get<string>(key);
      let a = uid ? await get<Account>("account:" + uid) : undefined;
      if (path !== "login" && pw.length < 10)
        fail(400, "Use at least 10 characters for your password.");
      let recovery = "";
      if (path === "register") {
        const secret = str("invite");
        const inviteKey = "invite:" + secret.slice(0, 32);
        const checkInvite = async () => {
          if (!media.direct) return;
          if (!/^[a-f0-9]{64}$/.test(secret))
            fail(403, "Open your personal invitation link to register.");
          const inv = await get<Invitation>(inviteKey);
          if (!inv || inv.until <= Date.now() || inv.hash !== digest(secret))
            fail(403, "This invitation has expired or was already used. Ask for a new link.");
          return inv;
        };
        await checkInvite();
        recovery = token();
        a = {
          email,
          id: token(),
          version: token(),
          created: Date.now(),
          suspended: false,
          password: await hash(pw),
          recovery: digest(recovery),
        };
        const account = a;
        await exclusive(async () => {
          if (await get(key)) fail(409, "Email already registered. Try signing in.");
          const inv = await checkInvite();
          const puts: Pair[] = [
            [key, account.id],
            ["account:" + account.id, account],
          ];
          if (inv?.owner) {
            if (await get("owner")) fail(403, "The owner is already registered.");
            account.owner = true;
            puts.push(["owner", account.id]);
          }
          await db.commit(puts, inv ? [inviteKey] : []);
        });
      } else {
        if (!a || a.suspended) fail(401, "Check your account details.");
        if (path === "login") {
          if (!(await matches(pw, a.password))) fail(401, "Check your account details.");
        } else {
          const password = await hash(pw);
          recovery = token();
          a = await exclusive(async () => {
            const current = await get<Account>("account:" + uid);
            if (!current || current.suspended || current.recovery !== digest(str("code").trim()))
              fail(401, "Check your recovery code.");
            const next = { ...current, password, recovery: digest(recovery), version: token() };
            await db.put("account:" + uid, next);
            return next;
          });
        }
      }
      return result(
        { ...user(a), recovery },
        await issue("account", { user: a.id, version: a.version }, 604800),
      );
    }
    if (post && path === "logout") {
      await db.del("session:" + digest(cookies["account"] || ""));
      return result({}, cookie("account", "", 0));
    }
    const s = await session("account");
    const account = s?.user ? await get<Account>("account:" + s.user) : null;
    const me = account && !account.suspended && account.version === s?.version ? account : null;
    if (!post && path === "me") return result(me ? user(me) : null);
    const live = async (gid: string) => {
      const e = await get<Entry>("gift:" + gid);
      if (
        !e?.live ||
        e.status !== "Published" ||
        (await get<Account>("account:" + e.owner))?.suspended !== false
      )
        fail();
      return { ...e, live: e.live };
    };
    if (!post && action === "open") return result(cover((await live(id)).live));
    if (post && action === "unlock") {
      const e = await live(id);
      if (e.live.locked) {
        await rate("unlock:" + id, 8);
        if (!e.livePin || !(await matches(str("pin"), e.livePin)))
          fail(401, "Almost! Try your passkey again.");
        await db.del("rate:" + digest("unlock:" + id));
      }
      await exclusive(async () => {
        const latest = await live(id);
        if (latest.revision !== e.revision) fail();
        await db.put("gift:" + id, { ...latest, opens: latest.opens + 1 });
      });
      const { title, musicName, videoName, consent, ...recipient } = e.live;
      return result(
        recipient,
        await issue("access_" + id, { gift: id, version: e.revision }, 7200),
      );
    }
    if (!post && action === "file" && /^[a-f0-9]{32}$/.test(id)) {
      let uid = me?.id;
      const gid = url.searchParams.get("gift");
      if (gid) {
        if (!/^[a-f0-9]{32}$/.test(gid)) fail();
        const e = await live(gid),
          access = await session("access_" + gid);
        if (access?.gift !== gid || access.version !== e.revision || !assets(e.live).includes(id))
          fail();
        uid = e.owner;
      }
      if (!uid) fail();
      const f = await get<FileMeta>("file:" + uid + ":" + id);
      if (!f) fail();
      const range = req.headers.get("range")?.match(/^bytes=(\d+)-(\d*)$/);
      const start = Number(range?.[1] || 0),
        end = Math.min(Number(range?.[2] || f.size - 1), f.size - 1);
      if (start > end) fail(416, "Invalid range.");
      const stream = await media.read(uid, id, start, end);
      return new Response(stream, {
        status: range ? 206 : 200,
        headers: {
          "Content-Type": f.mime,
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
          "Cross-Origin-Resource-Policy": "same-origin",
          "Content-Security-Policy": "default-src 'none'; sandbox",
          "Accept-Ranges": "bytes",
          "Content-Length": String(end - start + 1),
          ...(range ? { "Content-Range": "bytes " + start + "-" + end + "/" + f.size } : {}),
        },
      });
    }
    if (!me) fail(401, "Sign in to continue.");
    if (
      (!media.direct || path === "prepare" || path === "admin") &&
      Date.now() - lastClean > 3600000
    ) {
      lastClean = Date.now();
      await cleanup().catch(() => console.warn("Media cleanup postponed"));
    }
    if (media.direct && (path === "invites" || action === "revoke")) {
      if (!isAdmin(me)) fail(403, "Administrator access required.");
      if (!post && path === "invites")
        return result(
          (await list<Invitation>("invite:"))
            .filter(([, v]) => !v.owner && v.until > Date.now())
            .map(([, v]) => ({ id: v.id, created: v.created, until: v.until })),
        );
      if (post && path === "invites") {
        const id = token(),
          secret = id + token(),
          created = Date.now();
        await db.put("invite:" + id, { id, hash: digest(secret), created, until: created + week });
        return result({ secret });
      }
      if (post && action === "revoke" && id) {
        await db.del("invite:" + id);
        return result({});
      }
      fail();
    }
    if (action === "admin") {
      if (!isAdmin(me)) fail(403, "Administrator access required.");
      if (post)
        return exclusive(async () => {
          if (id === "settings") {
            await db.put("settings", limits.parse(body));
            return result({});
          }
          const a = await get<Account>("account:" + id);
          if (!a || a.id === me.id || isAdmin(a)) fail();
          await db.commit([
            ["account:" + id, { ...a, suspended: !a.suspended, version: token() }],
            ["audit:" + Date.now(), { admin: me.id, id, suspended: !a.suspended }],
          ]);
          return result({});
        });
      return result({
        accounts: (await list<Account>("account:")).map(([, a]) => ({
          ...user(a),
          created: a.created,
          suspended: a.suspended,
        })),
        gifts: (await list<Entry>("gift:")).map(([, e]) => ({
          id: e.id,
          owner: e.owner,
          status: e.status,
          occasion: e.gift.occasion,
          theme: e.gift.theme,
          created: e.created,
          updated: e.updated,
          opens: e.opens,
        })),
        storage: (await list<FileMeta>("file:")).reduce((n, [, f]) => n + f.size, 0),
        cfg,
      });
    }
    if (!post && path === "gifts")
      return result((await owned(me.id)).map(info).sort((a, b) => b.updated - a.updated));

    const detect = async (data: Buffer, size: number, videoLimit: number) => {
      const kind = await fileTypeFromBuffer(data).catch(() => undefined);
      let mime = kind?.mime || "";
      if (mime === "audio/x-m4a" || kind?.ext === "m4a") mime = "audio/mp4";
      if (mime === "audio/opus" || kind?.ext === "oga") mime = "audio/ogg";
      const limit: Record<string, number> = {
        "image/jpeg": 12,
        "image/png": 12,
        "image/webp": 12,
        "audio/mpeg": 25,
        "audio/mp4": 25,
        "audio/wav": 25,
        "audio/ogg": 25,
        "audio/x-wav": 25,
        "video/mp4": videoLimit,
        "video/webm": videoLimit,
      };
      if (!limit[mime] || size > limit[mime]! * MB)
        fail(
          400,
          "Unsupported file or size. Use a photo up to 12 MB, audio up to 25 MB or video up to " +
            videoLimit +
            " MB.",
        );

      return mime;
    };
    if (post && path === "prepare" && media.direct) {
      const size = z
        .number()
        .int()
        .positive()
        .max(50 * MB)
        .parse(body["size"]);
      const key = token();
      await rate("upload:" + me.id, 60);
      await exclusive(async () => {
        const rows = [...(await list<FileMeta>("file:")), ...(await list<FileMeta>("pending:"))];
        const total = (mine: boolean) =>
          rows.reduce((n, [, f]) => n + (!mine || f.owner === me.id ? f.size : 0), size);
        if (total(true) > cfg.storage * MB || total(false) > 900 * MB)
          fail(400, "Storage limit reached.");
        await db.put("pending:" + me.id + ":" + key, { owner: me.id, size, created: Date.now() });
      });
      const url = await media.direct.sign(me.id, key);
      return result({ id: key, url });
    }
    if (post && action === "complete" && media.direct && id) {
      const pending = "pending:" + me.id + ":" + id;
      const f = await get<FileMeta>(pending);
      if (!f || f.created + 2 * 3600000 < Date.now())
        fail(400, "Upload expired. Please try again.");
      const { size, data } = await media.direct.inspect(me.id, id);
      if (size !== f.size) fail(400, "Upload size changed.");
      const mime = await detect(data, size, 50);
      return exclusive(async () => {
        if (!(await get(pending))) fail(409, "Upload already completed.");
        await db.commit(
          [["file:" + me.id + ":" + id, { ...f, mime, created: Date.now() }]],
          [pending],
        );
        return result({ id, mime });
      });
    }
    if (post && path === "upload" && media.write) {
      const data = await bytes(req, 80 * MB);
      const mime = await detect(data, data.length, 80);
      const write = media.write;
      return exclusive(async () => {
        if ((await files(me.id)).reduce((n, [, f]) => n + f.size, data.length) > cfg.storage * MB)
          fail(400, "Storage limit reached.");
        const key = token();
        await write(key, data);
        await db.put("file:" + me.id + ":" + key, {
          owner: me.id,
          mime,
          size: data.length,
          created: Date.now(),
        });
        return result({ id: key, mime });
      });
    }
    const mine = async () => {
      const e = await get<Entry>("gift:" + id);
      if (!e || e.owner !== me.id) fail();
      return e;
    };
    if (!post && action === "edit") return result(info(await mine()));
    if (!post) fail();
    const pin = str("pin");
    if (pin && !/^\d{4}$/.test(pin)) fail(400, "Choose four digits.");
    const newHash = pin && (action === "save" || action === "publish") ? await hash(pin) : "";
    if (action === "preview") {
      const e = await mine();
      await rate("preview:" + id, 12);
      if (!e.pin || !(await matches(pin, e.pin))) fail(401, "Try your passkey again.");
      return result(true);
    }
    return exclusive(async () => {
      const now = Date.now();
      if (action === "new" || action === "duplicate") {
        if ((await owned(me.id)).length >= cfg.gifts) fail(400, "Gift limit reached.");
        const gift =
          action === "new"
            ? schema.parse({
                occasion: str("occasion"),
                theme: cfg.themes[0],
                accent: cfg.themes[0],
              })
            : (await mine()).gift;
        const e: Entry = {
          id: token(),
          owner: me.id,
          gift,
          created: now,
          updated: now,
          status: "Draft",
          pin: "",
          hasPin: false,
          liveTo: "",
          live: null,
          livePin: "",
          revision: token(),
          opens: 0,
        };
        await db.commit([
          ["gift:" + e.id, e],
          ["owns:" + me.id + ":" + e.id, e.id],
        ]);
        return result(info(e));
      }
      const e = await mine();
      if (action === "archive" || action === "unpublish") {
        e.live = null;
        e.livePin = "";
        e.status = action === "archive" ? "Archived" : "Draft";
        e.revision = token();
      } else if (action === "save" || action === "publish") {
        const g = schema.parse(body["gift"]);
        await Promise.all(
          assets(g).map(async (fid) => {
            const f = await get<FileMeta>("file:" + me.id + ":" + fid);
            if (
              !f ||
              !f.mime.startsWith(fid === g.music ? "audio/" : fid === g.video ? "video/" : "image/")
            )
              fail(400, "Please check the uploaded files.");
          }),
        );
        if (g.photos.some((p) => !p.id) || new Set(assets(g)).size !== assets(g).length)
          fail(400, "Invalid media.");
        e.gift = g;
        e.pin = g.locked ? newHash || e.pin : "";
        if (action === "publish") {
          const msg = validate(g, !!e.pin);
          if (msg) fail(400, msg);
          if (
            !cfg.themes.includes(g.theme) ||
            g.photos.length > cfg.photos ||
            (!cfg.music && g.music) ||
            (!cfg.video && g.video)
          )
            fail(400, "Check available themes and media limits.");
          e.live = g;
          e.livePin = e.pin;
          e.status = "Published";
          e.revision = token();
        }
      } else fail();
      e.updated = now;
      await db.put("gift:" + id, e);
      return result(info(e));
    });
  }
  return {
    close: () => db.close(),
    fetch: async (req: Request, ip = "local") => {
      try {
        return await handle(req, ip);
      } catch (err) {
        if (err instanceof Fault)
          return Response.json({ error: err.message }, { status: err.status });
        if (err instanceof z.ZodError || err instanceof SyntaxError)
          return Response.json({ error: "Check the form values and try again." }, { status: 400 });
        console.error("Gift service error", err instanceof Error ? err.name : "unknown");
        return Response.json({ error: "Could not complete your request." }, { status: 500 });
      }
    },
  };
}
