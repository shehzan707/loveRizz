import { createPortal } from "react-dom";
import { lazy, useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowLeft, RotateCcw, Eye, Smartphone, Monitor } from "lucide-react";
import {
  accents,
  api,
  cover,
  errorText,
  fileUrl,
  greeting,
  occasions,
  themes,
  validate,
  type Gift,
  type RecordInfo,
} from "@/lib/gifts";
import { Art, Choices } from "./common";
import { GiftIllustration, HeartLock } from "./romantic-illustrations";
import { Uploads } from "./uploads";
import { Formatted, RomanticGiftExperience } from "./romantic-gift";
const Share = lazy(() => import("./share").then((m) => ({ default: m.Share })));
const steps = [
  "Occasion",
  "Details",
  "Words",
  "Photos",
  "Music",
  "Passkey",
  "Extras",
  "Design",
  "Review",
];
type Props = {
  entry: RecordInfo;
  config: { photos: number; themes: number[]; music: boolean; video: boolean };
};
export function Builder({ entry, config }: Props) {
  const params = new URLSearchParams(location.search);
  const [step, go] = useState(params.has("preview") ? 8 : params.has("details") ? 1 : 0);
  const [g, change] = useState(entry.gift);
  const [pin, code] = useState(""),
    [confirmation, confirm] = useState("");
  const [saved, say] = useState("Draft saved"),
    [error, alert] = useState(""),
    [busy, wait] = useState(false);
  const [preview, show] = useState(params.has("preview")),
    [mobile, size] = useState(false),
    [version, restart] = useState(0);
  const [ready, published] = useState<RecordInfo>();
  const last = useRef(entry),
    queue = useRef(Promise.resolve()),
    dirty = useRef(false);
  const matched = pin.length === 4 && pin === confirmation;
  const invalid = g.locked && !!(pin || confirmation) && !matched;
  const warning = invalid
    ? "Enter the same four digits twice."
    : validate(g, matched || last.current.hasPin);
  const patch = (values: Partial<Gift>) => {
    change((prev) => ({ ...prev, ...values }));
    dirty.current = true;
    say("Saving…");
    alert("");
  };
  function save(publish = false) {
    const request = queue.current.then(async () => {
      const result = await api<RecordInfo>((publish ? "publish/" : "save/") + entry.id, {
        gift: g,
        pin: g.locked && matched ? pin : "",
      });
      last.current = result;
      return result;
    });
    queue.current = request.then(
      () => {},
      () => {},
    );
    return request;
  }
  useEffect(() => {
    if (!dirty.current || ready) return;
    let current = true;
    const t = setTimeout(
      () =>
        void save()
          .then(() => {
            if (!current) return;
            dirty.current = invalid;
            say(invalid ? "Passkeys don’t match" : "Draft saved");
          })
          .catch((e) => {
            if (current) say("Not saved · " + errorText(e));
          }),
      800,
    );
    return () => {
      current = false;
      clearTimeout(t);
    };
    // The timer belongs to this exact draft, including its transient passkey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [g, pin, confirmation, ready]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  async function finish(publish = false) {
    if ((publish && warning) || invalid) {
      alert(warning);
      return;
    }
    wait(true);
    try {
      const result = await save(publish);
      dirty.current = false;
      if (publish) {
        show(false);
        published(result);
        window.history.replaceState(window.history.state, "", "/share/" + entry.id);
        window.scrollTo(0, 0);
      } else location.assign("/dashboard");
    } catch (e) {
      alert(errorText(e));
    } finally {
      wait(false);
    }
  }

  const next = (i: number) => {
    alert("");
    go(i);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const front = cover(g);
  const check = (key: keyof Gift, label: string) => (
    <label>
      <input
        type="checkbox"
        checked={!!g[key]}
        onChange={(e) => patch({ [key]: e.target.checked })}
      />
      {label}
    </label>
  );
  const field = (key: keyof Gift, label: string, placeholder = "", rows = 0, type = "text") => {
    const value = String(g[key]),
      max = key === "letter" ? 12000 : rows ? 1600 : 180;
    return (
      <div className="field">
        <label>
          {label}
          {rows ? (
            <textarea
              rows={rows}
              value={value}
              maxLength={max}
              placeholder={placeholder}
              onChange={(e) => patch({ [key]: e.target.value })}
            />
          ) : (
            <input
              type={type}
              maxLength={max}
              placeholder={placeholder}
              value={value}
              onChange={(e) => patch({ [key]: e.target.value })}
            />
          )}
        </label>
        {rows > 0 && (
          <div className="between">
            {key !== "reasons" && (
              <button
                onClick={(e) => {
                  const el = e.currentTarget.closest(".field")!.querySelector("textarea")!;
                  const { selectionStart: a, selectionEnd: b } = el;
                  if (value.length + 4 > max) return;
                  patch({
                    [key]: value.slice(0, a) + "**" + value.slice(a, b) + "**" + value.slice(b),
                  });
                  requestAnimationFrame(() => {
                    el.focus();
                    el.setSelectionRange(a + 2, b + 2);
                  });
                }}
              >
                <b>Bold</b>
              </button>
            )}
            <small>
              {value.length} / {max}
            </small>
          </div>
        )}
      </div>
    );
  };
  const upload = (kind: "photos" | "music" | "video") => (
    <Uploads kind={kind} g={g} patch={patch} limit={config.photos} loading={wait} />
  );
  async function unlock(v: string) {
    if (g.locked) {
      if (invalid) throw Error(warning);
      if (matched) {
        if (pin !== v) throw Error("Try your passkey again.");
      } else if (last.current.hasPin) await api("preview/" + entry.id, { pin: v });
      else throw Error("Set a passkey in step 6 to unlock the preview.");
    }
    return g;
  }
  const review = () => {
    if (invalid) {
      alert(warning);
      return;
    }
    document
      .querySelectorAll<HTMLMediaElement>(".workspace audio,.workspace video")
      .forEach((el) => el.pause());
    show(true);
    restart((n) => n + 1);
  };
  useEffect(() => {
    if (!preview) return;
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) show(false);
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [preview]);
  if (ready) return <Share entry={ready} pin={g.locked ? pin : ""} />;
  const previewContents = step === 2 ? [g.message, g.letter, g.closing] : [front.intro];
  return (
    <>
      {preview &&
        createPortal(
          <div className="previewScreen" role="dialog" aria-modal="true" aria-label="Gift preview">
            <div className="actions">
              <strong>Preview</strong>
              <button onClick={() => show(false)}>Edit details</button>
              <button aria-label="Mobile preview" aria-pressed={mobile} onClick={() => size(true)}>
                <Smartphone />
              </button>
              <button
                aria-label="Desktop preview"
                aria-pressed={!mobile}
                onClick={() => size(false)}
              >
                <Monitor />
              </button>
              <button onClick={() => restart((n) => n + 1)}>
                <RotateCcw />
                Restart preview
              </button>
            </div>
            <div className={mobile ? "phone" : "wide"}>
              <RomanticGiftExperience key={version} front={front} unlock={unlock} />
            </div>
          </div>,
          document.body,
        )}
      <div className="between">
        <h1>{entry.status === "Published" ? "Edit your surprise" : "Create your surprise"}</h1>
        <span className="muted" role="status">
          {saved}
        </span>
      </div>
      <div className="track">
        {steps.map((s, i) => (
          <button
            key={s}
            disabled={busy}
            onClick={() => next(i)}
            aria-current={i === step ? "step" : undefined}
          >
            {i + 1}. {s}
          </button>
        ))}
      </div>
      <div className="workspace">
        <section className="panel stack">
          <h2>
            {
              [
                "What’s the occasion?",
                "Who’s it for?",
                "In your own words",
                "Collect your memories",
                "Choose your song",
                "A little secret",
                "One more surprise",
                "Make it yours",
                "Ready to send?",
              ][step]
            }
          </h2>
          <fieldset className="stack" disabled={busy}>
            {step === 0 && (
              <>
                <Choices
                  selected={g.occasion}
                  choose={(occasion) => patch({ occasion, custom: "" })}
                />
                {g.occasion === "Custom" && field("custom", "Occasion name")}
              </>
            )}
            {step === 1 && (
              <>
                {field("title", "Gift title (only you see this)", "My surprise")}
                <div className="pair">
                  {field("to", "Recipient’s name")}
                  {field("from", "Your name")}
                  {field("nickname", "Nickname or relationship")}
                  {field("date", "Special date", "", 0, "date")}
                </div>
                <p className="muted">
                  Anyone with the link sees the opening, welcome, and hint before unlocking. The
                  opening uses the recipient’s name unless you customize it.
                </p>
                {field("opening", "Opening message", front.opening)}
                {field("welcome", "Welcome heading", greeting(g))}
                {field("intro", "Short welcome", "", 2)}
              </>
            )}
            {step === 2 && (
              <>
                <p>
                  Leave any section blank to skip it. Select text and choose Bold to emphasize it.
                </p>
                {field("message", g.occasion + " message", "", 3)}
                {field("letter", "Personal letter", "Write your letter here…", 7)}
                {field("signature", "Signature", g.from)}
                {field("closing", "Closing message", "", 3)}
              </>
            )}
            {step === 3 && (
              <>
                {check("timeline", "Arrange dated photos as a timeline")}
                {upload("photos")}
              </>
            )}
            {step === 4 && (
              <>
                <p>
                  Your song fades in after the gift is unlocked. It pauses while the closing video
                  plays.
                </p>
                {config.music || g.music ? upload("music") : "Music uploads are disabled."}
              </>
            )}
            {step === 5 && (
              <>
                {check("locked", "Protect my surprise with a four-digit passkey")}
                {g.locked ? (
                  <>
                    <p>
                      {last.current.hasPin
                        ? "Leave both fields blank to keep your saved passkey."
                        : "Send the passkey separately from your gift link."}
                    </p>
                    <div className="pair">
                      {[pin, confirmation].map((v, i) => (
                        <label key={i}>
                          {i ? "Confirm passkey" : "New passkey"}
                          <input
                            type="password"
                            inputMode="numeric"
                            autoComplete="new-password"
                            maxLength={4}
                            value={v}
                            onChange={(e) => {
                              (i ? confirm : code)(e.target.value.replace(/\D/g, ""));
                              patch({});
                            }}
                          />
                        </label>
                      ))}
                    </div>
                    {field("hint", "Public hint (optional)", "A date only we know")}
                  </>
                ) : (
                  <p>Anyone with your link can open and save the contents.</p>
                )}
              </>
            )}
            {step === 6 && (
              <>
                {check("candles", "Birthday candle · tap to reveal the occasion message")}
                {check("bouquet", "Interactive tulip bouquet")}
                {check("secret", "Seal the closing message in an envelope")}
                {field("reasons", "Reasons they’re special", "One reason per line", 3)}
                <h2>Closing video</h2>
                {field("videoHeading", "Video heading")}
                {config.video || g.video ? upload("video") : "Video uploads are disabled."}
              </>
            )}
            {step === 7 && (
              <>
                <div className="actions">
                  {themes.map(
                    (v, i) =>
                      config.themes.includes(i) && (
                        <button
                          key={v}
                          aria-pressed={g.theme === i}
                          onClick={() => patch({ theme: i, accent: i })}
                          className={"themeChoice theme" + i}
                        >
                          <span className="tulip" />
                          {v}
                        </button>
                      ),
                  )}
                </div>
                <label>
                  Ink colour
                  <select value={g.accent} onChange={(e) => patch({ accent: +e.target.value })}>
                    {["Burgundy", "Rose", "Plum", "Copper", "Cherry"].map((a, i) => (
                      <option key={a} value={i}>
                        {a}
                      </option>
                    ))}
                  </select>
                </label>
                {check("classic", "Classic serif lettering")}
                {check("ivory", "Ivory gift box")}
                {check("gentle", "Gentle motion")}
                {check("illustration", "Watercolour tulips on the welcome screen")}
              </>
            )}
            {step === 8 && (
              <>
                <p>
                  {g.occasion} · {g.photos.length} photos · {g.music ? "Music" : "No music"} ·{" "}
                  {g.video ? "Video" : "No video"} ·{" "}
                  {g.locked ? "Protected" : "Anyone with the link"}
                </p>
                <p>Visible before unlock</p>
                <blockquote>
                  {front.opening}
                  <br />
                  {front.welcome}
                  <br />
                  {front.intro}
                  <br />
                  {front.hint}
                </blockquote>
                {warning && <p role="alert">{warning}</p>}
                <button className="btn outline" onClick={review}>
                  <Eye />
                  Preview the full gift
                </button>
                <p className="muted">
                  {entry.status === "Published"
                    ? "Publishing updates the existing link."
                    : "Publishing creates your shareable link."}{" "}
                  Anyone who unlocks the gift can save and share its contents.
                </p>
              </>
            )}
          </fieldset>
          {error && <p role="alert">{error}</p>}
          <div className="between">
            <button disabled={step === 0 || busy} onClick={() => next(step - 1)}>
              <ArrowLeft /> Back
            </button>
            <button disabled={busy} onClick={() => finish()}>
              Save draft
            </button>
            <button
              className="btn small"
              disabled={busy || (step === 8 && !!warning)}
              onClick={() => (step === 8 ? finish(true) : next(step + 1))}
            >
              {step === 8
                ? entry.status === "Published"
                  ? "Publish changes"
                  : "Publish gift"
                : "Continue"}{" "}
              <ArrowRight />
            </button>
          </div>
        </section>
        <aside
          className={"panel live stack theme" + g.theme + (g.ivory ? " ivory" : "")}
          style={{ color: accents[g.accent] }}
        >
          <small>Live preview</small>
          {step === 5 ? (
            <HeartLock />
          ) : g.photos[0] && step === 3 ? (
            <img alt="Featured" src={fileUrl(g.photos[0].id)} />
          ) : step === 1 || step === 7 ? (
            <Art i={4} />
          ) : step === 0 ? (
            <Art i={occasions.indexOf(g.occasion)} />
          ) : (
            <GiftIllustration />
          )}
          <h2 style={{ fontFamily: g.classic ? "EB Garamond" : "var(--script)" }}>
            {step === 5
              ? front.hint || "Enter the passkey"
              : step === 1 || step === 2
                ? front.welcome
                : front.opening}
          </h2>
          {previewContents.filter(Boolean).map((s, i) => (
            <p key={i}>
              <Formatted value={s} />
            </p>
          ))}
          <button disabled={busy} onClick={review}>
            <Eye />
            Full preview
          </button>
        </aside>
      </div>
    </>
  );
}
