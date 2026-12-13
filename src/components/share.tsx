import { useEffect, useState } from "react";
import { Copy, ExternalLink, Share2, Download } from "lucide-react";
import { qrDesign } from "@/lib/qr";
import { urlFor, type RecordInfo } from "@/lib/gifts";
import { Art } from "./common";
export function Share({ entry: e, pin = "" }: { entry: RecordInfo; pin?: string }) {
  const [heart, toggle] = useState(true),
    [svg, set] = useState(""),
    [status, say] = useState("");
  const url = urlFor(e.id);
  useEffect(() => {
    set("");
    say("");
    const t = setTimeout(() => {
      try {
        set(qrDesign(url, heart).svg);
      } catch {
        if (heart) toggle(false);
        else say("Code unavailable. Copy the link instead.");
      }
    }, 25);
    return () => clearTimeout(t);
  }, [url, heart]);
  const data = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      say(value === pin ? "Passkey copied" : "Link copied");
    } catch {
      window.prompt("Select and copy", value);
    }
  }
  async function share() {
    if (!navigator.share) return copy(url);
    try {
      await navigator.share({ title: "A surprise for you", url });
    } catch (e) {
      if ((e as Error).name !== "AbortError") void copy(url);
    }
  }
  async function download() {
    const img = new Image();
    img.src = data;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    c.getContext("2d")!.drawImage(img, 0, 0);
    const a = document.createElement("a");
    a.download = "surprise.png";
    a.href = c.toDataURL();
    a.click();
  }
  return (
    <section className="sharePanel panel">
      <div className="cardPrint">
        <Art i={4} />
        <h2>For {e.liveTo}</h2>
        {svg ? <img alt="Scan for your surprise" src={data} /> : <p>Preparing QR…</p>}
        <p>Scan for your surprise</p>
      </div>
      <div className="stack">
        <h1>Your surprise is ready!</h1>
        <div className="actions">
          {["Heart QR", "Classic QR"].map((v, i) => (
            <button
              key={v}
              className={"btn small " + (heart === (i === 0) ? "" : "outline")}
              onClick={() => toggle(!i)}
            >
              {v}
            </button>
          ))}
        </div>
        <input
          aria-label="Gift link"
          readOnly
          value={url}
          onClick={(e) => e.currentTarget.select()}
        />
        <div className="actions">
          <button className="btn small" onClick={() => copy(url)}>
            <Copy /> Copy link
          </button>
          <a target="_blank" rel="noreferrer" href={url}>
            Open gift <ExternalLink />
          </a>
          <button onClick={share}>
            <Share2 /> Share
          </button>
          <a
            href={"https://wa.me/?text=" + encodeURIComponent("A surprise for you " + url)}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp
          </a>
        </div>
        {pin && <button onClick={() => copy(pin)}>Copy passkey separately</button>}
        {svg && (
          <div className="actions">
            <button onClick={download}>
              <Download /> PNG
            </button>
            <a href={data} download="surprise.svg">
              SVG
            </a>
            <button onClick={() => print()}>Print card</button>
          </div>
        )}
        <p role="status">{status}</p>
        {["localhost", "127.0.0.1"].includes(location.hostname) && (
          <p className="muted">
            Local preview link. Other devices need a public deployment of this service.
          </p>
        )}
        <div className="actions">
          <a href={"/edit/" + e.id}>Edit gift</a>
          <a href="/dashboard">My gifts</a>
        </div>
      </div>
    </section>
  );
}
