import { useState, useEffect, useRef, type CSSProperties } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Delete,
  Heart,
  Music2,
  Pause,
  X,
  RotateCcw,
} from "lucide-react";
import { GiftIllustration, HeartLock } from "./romantic-illustrations";
import { Art } from "./common";
import {
  accents,
  api,
  cover,
  errorText,
  fileUrl,
  schema,
  type Gift,
  type Cover,
} from "@/lib/gifts";

function Tulip({ i }: { i: number }) {
  return (
    <span
      className="tulip"
      aria-hidden
      style={{ backgroundPosition: (i % 3) * 50 + "% " + (i % 6 > 2 ? 100 : 0) + "%" }}
    />
  );
}
function Bloom({ skip }: { skip: () => void }) {
  return (
    <>
      <div className="bloom" aria-hidden>
        {Array.from({ length: 88 }, (_, i) => {
          const row = Math.floor(i / 11),
            col = i % 11;
          const angle = ((i * 137) % 86) - 43;
          return (
            <div
              key={i}
              style={{
                left: col * 10 + (row % 2 ? 4 : 0) + "%",
                top: row * 14 + "%",
                rotate: angle + "deg",
                width: 19 + (i % 4) + "cqw",
                animationDelay:
                  0.1 +
                  Math.min(col, 10 - col, row) * 0.4 +
                  row * 0.07 +
                  ((i * 13) % 17) / 27 +
                  "s",
              }}
            >
              <Tulip i={(i * 7 + row * 3 + Math.floor(i / 3)) % 6} />
            </div>
          );
        })}
      </div>
      <button className="skip" onClick={skip}>
        Skip flowers
      </button>
    </>
  );
}
function Wreath() {
  return (
    <div className="wreath" role="status" aria-label="Opening your surprise">
      {Array.from({ length: 12 }, (_, i) => (
        <div key={i} style={{ rotate: i * 30 + "deg" }}>
          <Tulip i={i} />
        </div>
      ))}
    </div>
  );
}
export function Formatted({ value }: { value: string }) {
  return (
    <>
      {value
        .split(/(\*\*[\s\S]+?\*\*)/g)
        .map((s, i) => (i % 2 ? <strong key={i}>{s.slice(2, -2)}</strong> : s))}
    </>
  );
}
function Letter({ gift: g }: { gift: Gift }) {
  const [n, set] = useState(0);
  const chars = Array.from(g.letter);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      set(chars.length);
      return;
    }
    const timer = setInterval(
      () =>
        set((i) => {
          if (i + 2 >= chars.length) clearInterval(timer);
          return i + 2;
        }),
      45,
    );
    return () => clearInterval(timer);
  }, [chars.length]);
  return (
    <article className="letter">
      {n < chars.length && (
        <button className="note" onClick={() => set(chars.length)}>
          Show full letter
        </button>
      )}
      <Formatted value={chars.slice(0, n).join("")} />
      {n >= chars.length && <p>{g.signature || g.from}</p>}
    </article>
  );
}
function Gallery({ gift: g, id }: { gift: Gift; id: string }) {
  const photos = g.timeline
    ? [...g.photos].sort((a, b) => (a.date || "z").localeCompare(b.date || "z"))
    : g.photos;
  const [index, set] = useState(-1);
  const down = useRef(0);
  const selected = photos[index];
  const move = (dir: number) => set((v) => (v + dir + photos.length) % photos.length);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (selected) dialog.current?.showModal();
  }, [selected]);
  return (
    <>
      <div className={"scrap " + (g.timeline ? "timeline" : "")}>
        {photos.map((p, i) => (
          <button
            key={p.id}
            style={{ animationDelay: Math.min(i, 5) * 0.14 + "s" }}
            onClick={() => set(i)}
          >
            <img
              src={fileUrl(p.id, id)}
              loading={i > 2 ? "lazy" : "eager"}
              style={{ objectPosition: "50% " + p.focus + "%" }}
              onError={(e) => (e.currentTarget.parentElement!.hidden = true)}
              alt={p.caption || "Memory " + (i + 1)}
            />
            {g.timeline && p.date && <small>{p.date}</small>}
            {p.caption}
          </button>
        ))}
      </div>
      {selected && (
        <dialog
          className="viewer"
          ref={dialog}
          onClose={() => set(-1)}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") move(-1);
            if (e.key === "ArrowRight") move(1);
          }}
          onTouchStart={(e) => (down.current = e.touches[0]!.clientX)}
          onTouchEnd={(e) => {
            const delta = e.changedTouches[0]!.clientX - down.current;
            if (Math.abs(delta) > 48) move(delta > 0 ? -1 : 1);
          }}
        >
          <button aria-label="Close" onClick={() => dialog.current?.close()}>
            <X />
          </button>
          <img src={fileUrl(selected.id, id)} alt={selected.caption || "Memory"} />
          <p>{selected.caption}</p>
          {photos.length > 1 && (
            <>
              <button aria-label="Previous photo" onClick={() => move(-1)}>
                <ChevronLeft />
              </button>
              <button aria-label="Next photo" onClick={() => move(1)}>
                <ChevronRight />
              </button>
            </>
          )}
        </dialog>
      )}
    </>
  );
}

function Extras({ g }: { g: Gift }) {
  const [blown, set] = useState(false);
  const [open, toggle] = useState<number[]>([]);
  return (
    <>
      {g.candles && (
        <button className={"cake " + (blown ? "out" : "")} onClick={() => set(true)}>
          <Art i={0} />
          {blown ? (
            <>
              <Tulip i={2} />
              <Formatted value={g.message || g.welcome || "Happy Birthday!"} />
            </>
          ) : (
            "Tap the candle and make a wish"
          )}
        </button>
      )}
      {g.reasons && (
        <div className="reasons">
          <h2>What makes you special</h2>
          {g.reasons
            .split("\n")
            .filter(Boolean)
            .map((line, i) => (
              <button key={i} onClick={() => toggle((a) => [...a, i])}>
                {open.includes(i) ? (
                  line
                ) : (
                  <>
                    <Tulip i={i} />
                    <span>Open {i + 1}</span>
                  </>
                )}
              </button>
            ))}
        </div>
      )}
      {g.bouquet && (
        <div className="bouquet">
          <h2>For you, {g.to}</h2>
          {[0, 1, 2, 3, 4].map((i) => (
            <button
              key={i}
              aria-label={"Bloom tulip " + (i + 1)}
              onClick={() => toggle((a) => [...a, -i - 1])}
              className={open.includes(-i - 1) ? "grown" : ""}
            >
              <Tulip i={open.includes(-i - 1) ? i + 1 : 0} />
            </button>
          ))}
          <p>Tap a tulip to help it bloom</p>
        </div>
      )}
    </>
  );
}

type Stage =
  "gift" | "bloom" | "welcome" | "key" | "unlocked" | "loading" | "memories" | "letter" | "final";
export function RomanticGiftExperience({
  front,
  unlock,
  id = "",
  demo = false,
}: {
  front: Cover;
  unlock: (pin: string) => Promise<Gift>;
  id?: string;
  demo?: boolean;
}) {
  const [stage, setStage] = useState<Stage>("gift");
  const [digits, setDigits] = useState(""),
    [hint, setHint] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [gift, setGift] = useState<Gift>();
  const [opened, unseal] = useState(false),
    [playing, playState] = useState(false),
    [video, setVideo] = useState(false);
  const audio = useRef<HTMLAudioElement>(null),
    frame = useRef(0),
    resume = useRef(false),
    root = useRef<HTMLDivElement>(null);
  const music = useRef(true);
  const play = (volume: number) => {
    const a = audio.current;
    if (!a || !a.src || !music.current) return;
    a.volume = 0;
    void a
      .play()
      .then(() => {
        cancelAnimationFrame(frame.current);
        const start = performance.now();
        const fade = (time: number) => {
          const progress = Math.min(1, Math.max(0, (time - start) / 850));
          a.volume = progress * volume;
          if (progress < 1) frame.current = requestAnimationFrame(fade);
        };
        frame.current = requestAnimationFrame(fade);
      })
      .catch(() => playState(false));
  };
  useEffect(() => {
    const player = audio.current;
    return () => {
      cancelAnimationFrame(frame.current);
      if (player && !player.paused) player.pause();
    };
  }, []);
  useEffect(() => {
    if (root.current) root.current.scrollTop = 0;
    const minimal = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next =
      stage === "bloom"
        ? "welcome"
        : stage === "unlocked"
          ? "loading"
          : stage === "loading"
            ? "memories"
            : null;
    if (!next) return;
    let alive = true;
    const first = gift?.photos[0];
    const ready = stage === "loading" && first ? new Image() : null;
    if (ready && first) ready.src = fileUrl(first.id, id);
    const t = setTimeout(
      async () => {
        if (ready?.decode)
          await Promise.race([
            ready.decode().catch(() => {}),
            new Promise((r) => setTimeout(r, 2400)),
          ]);
        if (alive) setStage(next);
      },
      minimal ? 100 : stage === "bloom" ? 4800 : stage === "unlocked" ? 900 : 1350,
    );
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [stage, gift, id]);
  async function submit(pin: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const g = await unlock(pin);
      if (!audio.current) return;
      setGift(g);
      if (g.music) {
        const a = audio.current;
        a.src = fileUrl(g.music, id);
        a.loop = g.loop;
        if (g.start)
          a.onloadedmetadata = () => {
            if (g.start < a.duration) a.currentTime = g.start;
          };
        else a.onloadedmetadata = null;
        play(g.volume);
      }
      setStage("unlocked");
    } catch (e) {
      setError(errorText(e));
      setDigits("");
    } finally {
      setBusy(false);
    }
  }
  const key = (d: string) => {
    if (busy) return;
    setError("");
    if (d === "Backspace") {
      setDigits((v) => v.slice(0, -1));
      return;
    }
    const next = digits + d;
    setDigits(next);
    if (next.length === 4) void submit(next);
  };
  useEffect(() => {
    if (stage !== "key") return;
    const listener = (e: KeyboardEvent) => {
      if (!e.repeat && (/^\d$/.test(e.key) || e.key === "Backspace")) {
        e.preventDefault();
        key(e.key);
      }
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  });
  const restart = () => {
    audio.current?.pause();
    audio.current?.removeAttribute("src");
    music.current = true;
    resume.current = false;
    setVideo(false);
    setGift(undefined);
    unseal(false);
    setDigits("");
    setError("");
    setHint(false);
    setStage("gift");
  };
  const g = gift;
  const afterVideo = () => {
    setVideo(false);
    if (resume.current && g) {
      resume.current = false;
      play(g.volume);
    }
  };
  return (
    <div
      ref={root}
      className={[
        "experience",
        "theme" + front.theme,
        front.classic ? "classic" : "",
        front.ivory ? "ivory" : "",
        front.gentle ? "gentle" : "",
        stage,
      ].join(" ")}
      style={{ "--wine": accents[front.accent] } as CSSProperties}
    >
      <audio
        ref={audio}
        onPlaying={() => playState(true)}
        onPause={() => playState(false)}
        onEnded={() => playState(false)}
      />
      {g?.music && !video && (
        <div className="player">
          <button
            className="sound"
            aria-label={playing ? "Pause music" : "Play music"}
            onClick={() => {
              music.current = !playing;
              if (playing) audio.current?.pause();
              else play(g.volume);
            }}
          >
            {playing ? (
              <Pause />
            ) : (
              <>
                <Music2 /> Play
              </>
            )}
          </button>
        </div>
      )}
      <div className="scene" key={stage === "bloom" ? "gift" : stage}>
        {(stage === "gift" || stage === "bloom") && (
          <button className="present" aria-label="Open your gift" onClick={() => setStage("bloom")}>
            <GiftIllustration />
            <h1>{front.opening}</h1>
            <small>(tap to open)</small>
          </button>
        )}
        {stage === "bloom" && <Bloom skip={() => setStage("welcome")} />}
        {stage !== "gift" && stage !== "bloom" && (
          <>
            <div className="corner">
              <Tulip i={1} />
              <Tulip i={0} />
              <Tulip i={2} />
            </div>
            <div className="corner second">
              <Tulip i={4} />
              <Tulip i={1} />
              <Tulip i={0} />
            </div>
          </>
        )}
        {stage === "welcome" && (
          <>
            <h1>{front.welcome}</h1>
            <p>
              <Formatted value={front.intro} />
            </p>
            {front.illustration && <Art i={4} />}
            <button
              className="reveal"
              onClick={() => (front.locked ? setStage("key") : void submit(""))}
              disabled={busy}
            >
              <HeartLock />
              There’s a little secret waiting for you.
              <small>(tap to {front.locked ? "unlock" : "reveal"})</small>
            </button>
            {error && <p role="alert">{error}</p>}
          </>
        )}
        {(stage === "key" || stage === "unlocked") && (
          <>
            <HeartLock />
            <h2>{stage === "unlocked" ? "Unlocked!" : "Enter the passkey"}</h2>
            <div className={"dots " + (error ? "shake" : "")}>
              {[0, 1, 2, 3].map((i) => (
                <Heart
                  key={i}
                  size={21}
                  fill={stage === "unlocked" || i < digits.length ? "currentColor" : "none"}
                />
              ))}
            </div>
            {stage === "key" ? (
              <>
                <div className="keypad">
                  {["1", "2", "3", "4", "5", "6", "7", "8", "9", "Back", "0", "Backspace"].map(
                    (d) => (
                      <button
                        key={d}
                        disabled={busy}
                        aria-label={d}
                        onClick={() =>
                          d === "Back" ? (setStage("welcome"), setDigits(""), setError("")) : key(d)
                        }
                      >
                        {d === "Backspace" ? <Delete /> : d === "Back" ? <ChevronLeft /> : d}
                      </button>
                    ),
                  )}
                </div>
                {front.hint &&
                  (hint || demo ? (
                    <p>{front.hint}</p>
                  ) : (
                    <button className="note" onClick={() => setHint(true)}>
                      Show hint
                    </button>
                  ))}
                {error && <p role="alert">{error}</p>}
              </>
            ) : (
              <div className="petals">
                {[1, 2, 3, 4, 5].map((i) => (
                  <i key={i} />
                ))}
              </div>
            )}
          </>
        )}
        {stage === "loading" && <Wreath />}
        {g && stage === "memories" && (
          <>
            <h1>{g.nickname || g.to}</h1>
            {g.date && <small>{g.date}</small>}
            {!g.candles && g.message && (
              <p>
                <Formatted value={g.message} />
              </p>
            )}
            {g.photos.length > 0 && <Gallery gift={g} id={id} />}
            <Extras g={g} />
            {g.letter ? (
              <button className="envelope" onClick={() => setStage("letter")}>
                <Art i={2} />
                Open your letter
              </button>
            ) : (
              <button className="next" onClick={() => setStage("final")}>
                One last thing <ChevronRight />
              </button>
            )}
          </>
        )}
        {g && stage === "letter" && (
          <>
            <Letter gift={g} />
            <button className="next" onClick={() => setStage("final")}>
              One last thing <ChevronRight />
            </button>
          </>
        )}
        {g && stage === "final" && (
          <>
            {g.video ? (
              <>
                <h2>{g.videoHeading}</h2>
                <video
                  controls
                  playsInline
                  src={fileUrl(g.video, id)}
                  onPlay={() => {
                    resume.current = !!audio.current && !audio.current.paused;
                    audio.current?.pause();
                    setVideo(true);
                  }}
                  onPause={afterVideo}
                  onEnded={afterVideo}
                />
              </>
            ) : (
              <Art i={4} />
            )}
            {g.secret && !opened && g.closing ? (
              <button className="envelope" onClick={() => unseal(true)}>
                <Art i={2} />
                One last secret
              </button>
            ) : (
              <h2>
                <Formatted value={g.closing || g.signature || g.from} />
              </h2>
            )}
            <button className="note next" onClick={restart}>
              <RotateCcw size={16} />
              Experience again
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function Recipient({ id }: { id: string }) {
  const [front, set] = useState<Cover>(),
    [failed, fail] = useState(false);
  useEffect(() => {
    let here = true;
    void api<Cover>("open/" + id)
      .then((v) => {
        if (here) set(v);
      })
      .catch(() => {
        if (here) fail(true);
      });
    return () => {
      here = false;
    };
  }, [id]);
  return front ? (
    <RomanticGiftExperience front={front} id={id} unlock={(pin) => api("unlock/" + id, { pin })} />
  ) : (
    <div className="experience">
      <div className="scene">
        {failed ? (
          <>
            <Art i={4} />
            <h2>This gift is unavailable.</h2>
            <p>Check the link with the sender.</p>
          </>
        ) : (
          <Wreath />
        )}
      </div>
    </div>
  );
}
export function Demo() {
  const [demoPin] = useState(() => String(1000 + Math.floor(Math.random() * 9000)));
  const sample = schema.parse({
    opening: "For you, Mira.",
    welcome: "Happy Birthday, Mira.",
    intro: "I saved a little sunshine for you.",
    to: "Mira",
    from: "Ari",
    hint: "Demo passkey · " + demoPin.split("").join(" "),
    message: "Remember the day we missed the ferry?",
    letter:
      "Dear Mira,\n\nWe had an hour to wait, two melting ice creams and absolutely nowhere to be. You made up stories about every boat that went past. I don’t remember a single one, but I remember laughing until my cheeks hurt.\n\nI hope this year gives us many more hours like that.",
    signature: "With love, Ari",
    closing: "Here’s to missing more ferries together.",
  });
  sample.music = "/demo.wav";
  sample.photos = ["That laugh", "Pistachio & strawberry", "The long way home"].map(
    (caption, i) => ({ id: "/memory" + i + ".webp", caption, date: "", focus: 50 }),
  );
  return (
    <>
      <a href="/" className="exitDemo">
        <X size={16} /> Exit demo
      </a>
      <RomanticGiftExperience
        demo
        front={cover(sample)}
        unlock={async (pin) => {
          if (pin !== demoPin) throw Error("Try the demo passkey shown here.");
          return sample;
        }}
      />
    </>
  );
}
