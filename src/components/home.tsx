import { useEffect, useState } from "react";
import { Heart, Gift, Play, Plus, Images, QrCode, Mail } from "lucide-react";
import { api } from "@/lib/gifts";
import { Header, Brand, Choices } from "./common";
const faq = [
  [
    "What does my recipient need to open a gift?",
    "Just a browser and your link or QR code. If you set a passkey, send the four digits separately. They don’t need an account.",
  ],
  [
    "Can I add our song?",
    "Yes. Upload an MP3, M4A, WAV or OGG file you have permission to use. Music starts after the reveal. Some browsers will ask for a tap to play.",
  ],
  [
    "Can I change a gift after sending it?",
    "Yes. Edit the draft in My gifts and publish the changes. The link and QR code stay the same. You can also unpublish a gift at any time.",
  ],
  [
    "How private are my memories?",
    "Your opening, welcome and hint are visible to anyone with the link. With a passkey enabled, photos, letters and music stay locked until the correct code is entered. Recipients can still save and share what they see.",
  ],
];
export function Home() {
  const [contact, set] = useState("");
  useEffect(() => {
    void api<{ contact: string }>("settings")
      .then((c) => set(c.contact))
      .catch(() => {});
  }, []);
  return (
    <>
      <Header home />
      <main className="home">
        <section className="hero">
          <div className="still">
            <img
              fetchPriority="high"
              src="/gift.webp"
              alt="Pink tulips, a satin bow, sunset photographs and a sealed letter"
            />
          </div>
          <div className="wrap">
            <div className="copy">
              <div className="kicker">
                <span /> <Heart size={15} fill="currentColor" />{" "}
                {import.meta.env.MODE === "vercel"
                  ? "By invitation · Friends and family"
                  : "Personalized digital gifts"}
              </div>
              <h1>
                Some feelings
                <br />
                deserve more
                <br />
                <em>than a message.</em>
                <svg className="scribble" viewBox="0 0 70 64" fill="none" aria-hidden>
                  <path
                    d="M29 57C25 49 3 27 8 15C13 2 26 12 30 27C40 2 62 -3 61 13C60 26 37 42 28 56L27 61"
                    stroke="currentColor"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                </svg>
              </h1>
              <p>
                Turn your photos, music, and heartfelt words into a beautiful digital surprise for
                someone special.
              </p>
              <div className="actions">
                <a className="btn" href="/create">
                  <Gift />
                  Create your surprise
                </a>
                <a className="btn outline" href="/demo">
                  <Play />
                  Experience a demo
                </a>
              </div>
            </div>
          </div>
        </section>
        <section className="wrap occasions" id="occasions">
          <h2>
            <i />
            Choose an occasion
            <i />
          </h2>
          <Choices />
        </section>
        <section className="steps" id="how">
          <div className="wrap">
            <h2>How it works</h2>
            <div className="three">
              {(
                [
                  [
                    Images,
                    "Make it yours",
                    "Pick an occasion. Add your favourite photos, a letter, and a song.",
                  ],
                  [
                    Mail,
                    "Open a preview",
                    "Watch the tulips bloom and try the passkey before you publish.",
                  ],
                  [
                    QrCode,
                    "Send the surprise",
                    "Share a personal link or print a heart-shaped QR code to slip into a card.",
                  ],
                ] as const
              ).map(([Icon, title, content]) => (
                <article key={String(title)}>
                  <Icon />
                  <h3>{String(title)}</h3>
                  <p>{String(content)}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
        <section className="wrap faq" id="faq">
          <h2>Frequently asked questions</h2>
          {faq.map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <Plus />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </section>
      </main>
      <footer>
        <div className="wrap bar">
          <Brand />
          <details>
            <summary>Privacy</summary>
            <p>
              We store your account, drafts, uploads and gift open counts to run the service.
              Unpublishing disables recipient access. Anyone with an unlocked gift can copy its
              contents.
            </p>
          </details>
          <details>
            <summary>Terms</summary>
            <p>
              Only share content you have permission to use. Respect the privacy of everyone
              pictured. Keep your recovery code secure.
            </p>
          </details>
          {contact ? (
            <a href={"mailto:" + contact}>Contact</a>
          ) : (
            <details>
              <summary>Contact</summary>
              <p>Contact the person who shared your gift for help with its passkey or contents.</p>
            </details>
          )}
        </div>
      </footer>
    </>
  );
}
