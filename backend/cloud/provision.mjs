// Run locally after setup.sql with production secrets in the process environment.
import { createHash, randomBytes } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
const { SUPABASE_URL: base, SUPABASE_SECRET_KEY: key, GIFT_ORIGIN: origin } = process.env;
if (
  !base ||
  !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(base) ||
  !key ||
  !origin ||
  new URL(origin).protocol !== "https:" ||
  new URL(origin).origin !== origin
)
  throw Error("Supply the Supabase URL, server key and HTTPS gift origin.");
async function request(path, data, method = "POST") {
  const response = await fetch(base + path, {
    method: data ? method : "GET",
    redirect: "error",
    headers: {
      apikey: key,
      ...(key.startsWith("eyJ") ? { Authorization: "Bearer " + key } : {}),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
  });
  if (!response.ok)
    throw Error("Provisioning failed on " + path.split("?")[0] + " (" + response.status + ")");
  return response.json();
}
const id = "loverizz-private";
const path = "/storage/v1/bucket";
const buckets = await request(path);
const bucket = buckets.find((b) => b.id === id);
if (!bucket) {
  await request(path, { id, name: id, public: false, file_size_limit: 50 * 1024 * 1024 });
} else if (bucket.public || Number(bucket.file_size_limit) !== 50 * 1024 * 1024) {
  throw Error("Existing bucket needs review. Expected private access with a 50 MiB limit.");
}
const read = async (k) =>
  (await request("/rest/v1/loverizz_records?select=value&key=eq." + k))[0]?.value;
const revision = await read("revision");
if (typeof revision !== "number") throw Error("Apply setup.sql first.");
if (await read("owner")) console.log("Owner already registered.");
else {
  const active = await request("/rest/v1/loverizz_records?select=value&key=like.invite:*");
  if (active.some(({ value }) => value.owner && value.until > Date.now()))
    throw Error("Owner setup link already issued. Check your private LoveRizz setup file.");
  const secret = randomBytes(32).toString("hex");
  const id = secret.slice(0, 32);
  const created = Date.now();
  const invite = {
    id,
    owner: true,
    hash: createHash("sha256").update(secret).digest("hex"),
    created,
    until: created + 7 * 86400000,
  };
  const file = join(homedir(), "LoveRizz-owner-" + created + ".html");
  const html =
    '<!doctype html><meta name="referrer" content="no-referrer"><title>LoveRizz setup</title><h1>LoveRizz</h1><p>Keep this link private. It expires in seven days. Delete this file after registering.</p><a href="' +
    origin +
    "/dashboard#invite=" +
    secret +
    '">Create the owner account</a>';
  await writeFile(file, html, { flag: "wx", mode: 0o600 });
  const valid = await request("/rest/v1/rpc/loverizz_commit", {
    expected: revision,
    puts: { ["invite:" + id]: invite },
    removals: [],
  });
  if (!valid) throw Error("Concurrent changes prevented setup. Discard the last file and retry.");
  console.log("Open the private setup file:", file);
}
