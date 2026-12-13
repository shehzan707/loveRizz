import { useEffect, useState, lazy, Suspense } from "react";
import { ArrowRight, Plus, Copy, QrCode, Share2 } from "lucide-react";
import {
  api,
  occasions,
  errorText,
  themes,
  fileUrl,
  urlFor,
  type User,
  type RecordInfo,
} from "@/lib/gifts";
import { Brand, Choices, Header, Art } from "./common";
import { Builder } from "./builder";
const Share = lazy(() => import("./share").then((m) => ({ default: m.Share })));
function SignIn({
  join,
  done,
  invite,
  restricted,
}: {
  join: boolean;
  invite: string;
  restricted: boolean;
  done: (u: User) => void;
}) {
  const [mode, set] = useState(invite || (join && !restricted) ? "register" : "login"),
    [error, say] = useState(""),
    [busy, wait] = useState(false);
  const [registered, remember] = useState<User & { recovery: string }>();
  return (
    <div className="auth">
      <Brand />
      <div className="panel stack">
        {registered ? (
          <>
            <h1>Keep this code safe</h1>
            <p>
              This one-time recovery code lets you reset your account password. Save it privately
              now. It won’t be shown again.
            </p>
            <code>{registered.recovery}</code>
            <button className="btn" onClick={() => done(registered)}>
              I saved my code <ArrowRight />
            </button>
          </>
        ) : (
          <form
            key={mode}
            className="stack"
            onSubmit={async (event) => {
              event.preventDefault();
              wait(true);
              say("");
              try {
                const u = await api<User & { recovery: string }>(mode, {
                  ...Object.fromEntries(new FormData(event.currentTarget)),
                  ...(mode === "register" ? { invite } : {}),
                });
                if (u.recovery) remember(u);
                else done(u);
              } catch (e) {
                say(errorText(e));
              } finally {
                wait(false);
              }
            }}
          >
            <h1>
              {mode === "register"
                ? "Create your account"
                : mode === "login"
                  ? "Welcome back"
                  : "Recover your account"}
            </h1>
            <p>
              {restricted
                ? invite
                  ? "Your personal invitation is ready. Choose a password to join LoveRizz."
                  : "LoveRizz is invite-only. Open the link you received to create your account."
                : join
                  ? "Sign in to save your surprise and keep your uploads private."
                  : "Manage your gifts in one place."}
            </p>
            <label>
              Email
              <input type="email" name="email" autoComplete="email" required />
            </label>
            {mode === "recover" && (
              <label>
                Recovery code
                <input name="code" required />
              </label>
            )}
            <label>
              {mode === "recover" ? "New password" : "Account password"}
              <input
                type="password"
                name="password"
                minLength={10}
                placeholder="At least 10 characters"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                required
              />
            </label>
            {error && <p role="alert">{error}</p>}
            <button disabled={busy} className="btn">
              {busy
                ? "Please wait…"
                : mode === "login"
                  ? "Sign in"
                  : mode === "register"
                    ? "Register"
                    : "Reset password"}
            </button>
            {(!restricted || invite || mode !== "login") && (
              <button
                type="button"
                onClick={() => {
                  set(mode === "login" ? "register" : "login");
                  say("");
                }}
              >
                {mode === "login" ? "Create an account" : "Already registered? Sign in"}
              </button>
            )}
            {mode === "login" && (
              <button
                type="button"
                onClick={() => {
                  say("");
                  set("recover");
                }}
              >
                Forgot your password?
              </button>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
function Dashboard() {
  const [items, set] = useState<RecordInfo[]>(),
    [filter, select] = useState("All"),
    [message, say] = useState("");
  const load = () =>
    api<RecordInfo[]>("gifts")
      .then(set)
      .catch((e) => say(errorText(e)));
  useEffect(() => {
    void load();
  }, []);
  async function action(e: RecordInfo, type: string) {
    try {
      const url = urlFor(e.id);
      if (type === "copy" || type === "share") {
        if (type === "share" && navigator.share) {
          await navigator.share({ url });
          return;
        }
        try {
          await navigator.clipboard.writeText(url);
          say("Gift link copied");
        } catch {
          prompt("Copy this link", url);
        }
        return;
      }
      if (
        type !== "duplicate" &&
        !confirm(
          type === "archive"
            ? "Archive this gift and disable its link?"
            : "Move this gift to drafts and disable its link?",
        )
      )
        return;
      await api(type + "/" + e.id, {});
      await load();
    } catch (err) {
      if ((err as Error).name !== "AbortError") say(errorText(err));
    }
  }
  const filtered = items?.filter((e) => filter === "All" || e.status === filter);
  return (
    <>
      <div className="between">
        <h1>My gifts</h1>
        <a className="btn small" href="/create">
          <Plus />
          New gift
        </a>
      </div>
      <div className="actions filters">
        {["All", "Draft", "Published", "Archived"].map((status) => (
          <button key={status} aria-pressed={filter === status} onClick={() => select(status)}>
            {status} {items?.filter((e) => status === "All" || e.status === status).length}
          </button>
        ))}
      </div>
      <p role="status">{message}</p>
      {!items && !message && "Loading gifts…"}
      {filtered?.length === 0 && (
        <section className="empty panel">
          <Art i={5} />
          <h2>{filter === "All" ? "Let’s make your first surprise" : "No gifts in this view"}</h2>
          <a className="btn" href="/create">
            Create a gift <ArrowRight />
          </a>
        </section>
      )}
      <div className="cards">
        {filtered?.map((e) => {
          const g = e.gift,
            edit = "/edit/" + e.id;
          return (
            <article key={e.id} className="panel stack">
              {g.photos[0] ? (
                <img
                  src={fileUrl(g.photos[0].id)}
                  alt=""
                  style={{ objectPosition: "50% " + g.photos[0].focus + "%" }}
                />
              ) : (
                <Art i={occasions.indexOf(g.occasion)} />
              )}
              <div>
                <small>
                  {e.status} · {g.custom || g.occasion}
                </small>
                <h2>{g.title || "For " + (g.to || "someone special")}</h2>
                <p>{g.to}</p>
                <small>
                  Created {new Date(e.created).toLocaleDateString()} · Edited{" "}
                  {new Date(e.updated).toLocaleString()}
                </small>
              </div>
              <div className="actions">
                <a className="btn small" href={edit}>
                  Edit
                </a>
                <a href={edit + "?preview=1"}>Preview</a>
                <button onClick={() => action(e, "duplicate")}>Duplicate</button>
              </div>
              {e.status === "Published" && (
                <>
                  <a className="muted" href={urlFor(e.id)}>
                    {urlFor(e.id)}
                  </a>
                  <div className="actions">
                    <button onClick={() => action(e, "copy")}>
                      <Copy />
                      Copy link
                    </button>
                    <a href={"/share/" + e.id}>
                      <QrCode /> QR code
                    </a>
                    <button onClick={() => action(e, "share")}>
                      <Share2 />
                      Share
                    </button>
                  </div>
                </>
              )}
              <div className="actions">
                {e.status !== "Archived" && (
                  <button onClick={() => action(e, "archive")}>Archive</button>
                )}
                {e.status !== "Draft" && (
                  <button onClick={() => action(e, "unpublish")}>
                    {e.status === "Published" ? "Unpublish" : "Restore draft"}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
type Config = {
  inviteOnly?: boolean;
  themes: number[];
  photos: number;
  music: boolean;
  video: boolean;
  storage: number;
  gifts: number;
  contact: string;
};
type Overview = {
  accounts: (User & { created: number; suspended: boolean })[];
  gifts: (Pick<RecordInfo, "id" | "status" | "created" | "updated" | "opens"> & {
    owner: string;
    occasion: string;
    theme: number;
  })[];
  storage: number;
  cfg: Config;
};
type Invite = { id: string; created: number; until: number };
function Invitations() {
  const [links, setLinks] = useState<Invite[]>([]),
    [url, setUrl] = useState(""),
    [message, say] = useState(""),
    [busy, wait] = useState(false);
  const load = () =>
    api<Invite[]>("invites")
      .then(setLinks)
      .catch((e) => say(errorText(e)));
  useEffect(() => {
    void load();
  }, []);
  async function change(id?: string) {
    wait(true);
    say("");
    try {
      if (id) {
        await api("revoke/" + id, {});
        if (url.includes(id)) setUrl("");
        say("Invitation revoked.");
      } else {
        const { secret } = await api<{ secret: string }>("invites", {});
        setUrl(location.origin + "/dashboard#invite=" + secret);
      }
      await load();
    } catch (e) {
      say(errorText(e));
    } finally {
      wait(false);
    }
  }
  return (
    <section className="panel stack">
      <div className="between">
        <h2>Invite friends and family</h2>
        <button className="btn small" disabled={busy} onClick={() => change()}>
          <Plus />
          New invitation
        </button>
      </div>
      <p>Each link works once and expires in seven days. Copy it before you leave this page.</p>
      {url && (
        <div className="actions">
          <input
            aria-label="New invitation link"
            value={url}
            readOnly
            onFocus={(e) => e.currentTarget.select()}
          />
          <button
            className="btn small"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                say("Invitation copied.");
              } catch {
                prompt("Copy this invitation", url);
              }
            }}
          >
            <Copy />
            Copy link
          </button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
      {links.map((link) => (
        <div className="between" key={link.id}>
          <small>
            {url.includes(link.id) ? "New · " : ""}
            {link.id.slice(0, 8)} · Expires {new Date(link.until).toLocaleString()}
          </small>
          <button disabled={busy} onClick={() => change(link.id)}>
            Revoke
          </button>
        </div>
      ))}
    </section>
  );
}
function Admin({ restricted }: { restricted: boolean }) {
  const [data, set] = useState<Overview>(),
    [q, search] = useState(""),
    [message, say] = useState("");
  const load = () =>
    api<Overview>("admin")
      .then(set)
      .catch((e) => say(errorText(e)));
  useEffect(() => {
    void load();
  }, []);
  if (!data) return <p>{message || "Loading overview…"}</p>;
  const { accounts, gifts, cfg } = data;
  const change = (v: Partial<Config>) => set({ ...data, cfg: { ...cfg, ...v } });
  const customers = accounts.filter(
    (a) =>
      a.email.includes(q.toLowerCase()) ||
      a.id.includes(q) ||
      gifts.some((g) => g.owner === a.id && g.id.includes(q)),
  );
  const live = gifts.filter((e) => e.status === "Published");
  async function update(id: string, body: unknown = {}) {
    try {
      await api("admin/" + id, body);
      say("Updated");
      await load();
    } catch (e) {
      say(errorText(e));
    }
  }
  return (
    <div className="stack">
      <h1>Administration</h1>
      {restricted && <Invitations />}
      <div className="metrics">
        {Object.entries({
          Customers: accounts.length,
          Gifts: gifts.length,
          Published: live.length,
          Active: live.filter((g) => !accounts.find((a) => a.id === g.owner)?.suspended).length,
          Drafts: gifts.filter((g) => g.status === "Draft").length,
          Today: gifts.filter(
            (g) => new Date(g.created).toDateString() === new Date().toDateString(),
          ).length,
          Opens: gifts.reduce((n, g) => n + g.opens, 0),
          "Storage (MB)": (data.storage / 1048576).toFixed(1),
        }).map(([k, v]) => (
          <div className="panel" key={k}>
            {k}
            <h2>{v}</h2>
          </div>
        ))}
      </div>
      <input
        type="search"
        placeholder="Find a customer email or gift ID"
        value={q}
        onChange={(e) => search(e.target.value)}
      />
      <div className="panel stack">
        <h2>Customers & gifts</h2>
        {customers.map((a) => {
          const list = gifts.filter((g) => g.owner === a.id);
          return (
            <div key={a.id}>
              <div className="between">
                <b>{a.email}</b>
                <span>
                  {a.suspended ? "Suspended" : "Active"} · {list.length} gifts · Joined{" "}
                  {new Date(a.created).toLocaleDateString()}
                </span>
                {!a.admin && (
                  <button
                    onClick={() => {
                      if (confirm("Change access for " + a.email + " and all their gifts?"))
                        void update(a.id);
                    }}
                  >
                    {a.suspended ? "Reactivate" : "Suspend"}
                  </button>
                )}
              </div>
              {list.map((g) => (
                <p className="muted" key={g.id}>
                  {g.id} · {g.occasion} · {themes[g.theme]} · {g.status} · {g.opens} opens · Created{" "}
                  {new Date(g.created).toLocaleDateString()} · Edited{" "}
                  {new Date(g.updated).toLocaleDateString()}
                </p>
              ))}
            </div>
          );
        })}
      </div>
      <div className="panel stack">
        <h2>Publishing settings</h2>
        <label>
          Public contact email
          <input
            type="email"
            value={cfg.contact}
            onChange={(e) => change({ contact: e.target.value })}
          />
        </label>
        {(["photos", "storage", "gifts"] as const).map((k, i) => (
          <label key={k}>
            {
              [
                "Photos per gift (1–20)",
                "Storage per customer (5–4096 MB)",
                "Gifts per customer (1–500)",
              ][i]
            }
            <input
              type="number"
              value={cfg[k]}
              onChange={(e) => change({ [k]: Number(e.target.value) })}
            />
          </label>
        ))}
        <div className="actions">
          {themes.map((t, i) => (
            <label key={t}>
              <input
                type="checkbox"
                checked={cfg.themes.includes(i)}
                onChange={(e) =>
                  change({
                    themes: e.target.checked
                      ? [...cfg.themes, i]
                      : cfg.themes.filter((j) => j !== i),
                  })
                }
              />
              {t}
            </label>
          ))}
          {(["music", "video"] as const).map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={cfg[k]}
                onChange={(e) => change({ [k]: e.target.checked })}
              />
              {k}
            </label>
          ))}
        </div>
        <button className="btn" onClick={() => update("settings", cfg)}>
          Save settings
        </button>
      </div>
      <p role="status">{message}</p>
    </div>
  );
}
export function Studio({ page, id = "" }: { page: string; id?: string }) {
  const [user, set] = useState<User | null>(),
    [entry, show] = useState<RecordInfo>(),
    [error, say] = useState(""),
    [occasion, pick] = useState(""),
    [busy, wait] = useState(false);
  const [invite, setInvite] = useState("");
  const [cfg, settings] = useState<Config>();
  useEffect(() => {
    const secret = new URLSearchParams(location.hash.slice(1)).get("invite");
    if (secret) {
      setInvite(secret);
      history.replaceState(history.state, "", location.pathname + location.search);
    }
    const o = new URLSearchParams(location.search).get("occasion");
    if (o && occasions.includes(o)) pick(o);
    void Promise.all([api<User | null>("me"), api<Config>("settings")])
      .then(([u, c]) => {
        set(u);
        settings(c);
      })
      .catch((e) => say(errorText(e)));
  }, []);
  useEffect(() => {
    if (user && id)
      void api<RecordInfo>("edit/" + id)
        .then(show)
        .catch((e) => say(errorText(e)));
  }, [id, user]);
  const create = async (o: string) => {
    if (busy) return;
    pick(o);
    wait(true);
    try {
      const e = await api<RecordInfo>("new", { occasion: o });
      location.replace("/edit/" + e.id + (o === "Custom" ? "" : "?details=1"));
    } catch (e) {
      say(errorText(e));
      wait(false);
    }
  };
  if (!error && user === null && (page !== "create" || occasion))
    return (
      <SignIn
        invite={invite}
        restricted={!!cfg?.inviteOnly}
        join={page === "create"}
        done={(u) => {
          setInvite("");
          set(u);
          if (page === "create") void create(occasion);
        }}
      />
    );
  if (!error && user === undefined)
    return (
      <div className="auth">
        <Brand />
        Opening your studio…
      </div>
    );
  return (
    <>
      <Header user={user || undefined} />
      <main className="wrap studio">
        <Suspense fallback="Opening…">
          {error ? (
            <p role="alert">{error}</p>
          ) : page === "create" ? (
            <div className="stack">
              <h1>Choose an occasion</h1>
              {busy ? (
                <p>Preparing your gift…</p>
              ) : (
                <>
                  <Choices selected={occasion} choose={(o) => (user ? void create(o) : pick(o))} />
                  {occasion && user && (
                    <button className="btn" onClick={() => create(occasion)}>
                      Continue with {occasion}
                    </button>
                  )}
                </>
              )}
            </div>
          ) : page === "admin" ? (
            <Admin restricted={!!cfg?.inviteOnly} />
          ) : page === "dashboard" ? (
            <>
              {invite && (
                <p role="status">
                  You’re already signed in. To register another account, sign out and reopen the
                  invitation.
                </p>
              )}
              <Dashboard />
              <small className="account">Account ID · {user?.id}</small>
            </>
          ) : entry && cfg ? (
            page === "share" ? (
              entry.status === "Published" ? (
                <Share entry={entry} />
              ) : (
                <p>Publish your gift to start sharing.</p>
              )
            ) : (
              <Builder entry={entry} config={cfg} />
            )
          ) : (
            <p>Loading…</p>
          )}
        </Suspense>
      </main>
    </>
  );
}
