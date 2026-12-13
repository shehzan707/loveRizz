import { useEffect, useState } from "react";
import { ArrowRight, Menu, X } from "lucide-react";
import { api, occasions, type User } from "@/lib/gifts";
export function Art({ i = 0 }: { i?: number }) {
  const n = [0, 1, 2, 3, 4, 5, 1, 2, 4, 2, 2, 5][i] ?? 5;
  return (
    <span
      aria-hidden
      className="art"
      style={{ backgroundPosition: (n % 3) * 50 + "% " + (n > 2 ? 100 : 0) + "%" }}
    />
  );
}
export function Brand() {
  return (
    <a className="brand" href="/">
      <img width={35} src="/mark.svg" alt="" />
      LoveRizz
    </a>
  );
}
export function Header({ user, home = false }: { user?: User | undefined; home?: boolean }) {
  const [open, set] = useState(false);
  const [customer, load] = useState(user);
  useEffect(() => {
    if (home)
      void api<User | null>("me")
        .then((v) => load(v || undefined))
        .catch(() => {});
  }, [home]);
  return (
    <header className="top">
      <div className="wrap bar">
        <Brand />
        <nav className={open ? "active" : ""} onClick={() => set(false)}>
          {home ? (
            <>
              <a href="#occasions">Occasions</a>
              <a href="#how">How it works</a>
              <a href="/demo">Demo</a>
              <a href="#faq">FAQ</a>
            </>
          ) : (
            <>
              <a href="/dashboard">My gifts</a>
              {customer?.admin && <a href="/admin">Administration</a>}
              <a href="/demo">Demo</a>
            </>
          )}
        </nav>
        <div className="actions">
          {customer && !home ? (
            <button
              onClick={async () => {
                await api("logout", {});
                location.assign("/");
              }}
            >
              Sign out
            </button>
          ) : (
            <a href="/dashboard">{customer ? "My gifts" : "Sign in"}</a>
          )}
          <a className="btn small" href="/create">
            Create a gift <ArrowRight />
          </a>
          <button
            className="hamb"
            aria-expanded={open}
            aria-label="Menu"
            onClick={() => set(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
    </header>
  );
}
export function Choices({
  selected,
  choose,
}: {
  selected?: string;
  choose?: (value: string) => void;
}) {
  return (
    <div className={"choices " + (choose ? "selecting" : "")}>
      {occasions.slice(0, choose ? undefined : 6).map((o, i) => {
        const content = (
          <>
            <Art i={i} />
            <span>{o}</span>
          </>
        );
        return choose ? (
          <button key={o} aria-pressed={o === selected} onClick={() => choose(o)}>
            {content}
          </button>
        ) : (
          <a key={o} href={"/create?occasion=" + encodeURIComponent(o)}>
            {content}
          </a>
        );
      })}
    </div>
  );
}
