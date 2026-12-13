import { useState } from "react";
import { UploadCloud } from "lucide-react";
import { api, errorText, fileUrl, type Gift } from "@/lib/gifts";

async function compress(file: File) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw Error("Choose a JPEG, PNG or WebP image.");
  if (file.size > 30 * 1048576) throw Error("Use a photo under 30 MB.");
  const img = await createImageBitmap(file);
  const ratio = Math.min(1, 2200 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = img.width * ratio;
  c.height = img.height * ratio;
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  img.close();
  return new Promise<Blob>((resolve, reject) =>
    c.toBlob(
      (b) => (b ? resolve(b) : reject(Error("Photo could not be compressed."))),
      "image/webp",
      0.9,
    ),
  );
}
const cloud = import.meta.env.MODE === "vercel";
async function send(blob: Blob, progress: (v: number) => void) {
  const upload = cloud
    ? await api<{ id: string; url: string }>("prepare", { size: blob.size })
    : null;
  const result = await new Promise<{ id: string; mime: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(upload ? "PUT" : "POST", upload?.url ?? "/api/upload");
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.upload.onprogress = (e) => progress(Math.round((e.loaded / blob.size) * 100));
    xhr.responseType = "json";
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve(xhr.response)
        : reject(Error(xhr.response?.error || "Could not upload."));
    xhr.onerror = () => reject(Error("Upload failed. Check your connection and retry."));
    xhr.send(blob);
  });
  return upload ? api<typeof result>("complete/" + upload.id, {}) : result;
}
type Props = {
  g: Gift;
  patch: (values: Partial<Gift>) => void;
  kind: "photos" | "music" | "video";
  limit: number;
  loading: (on: boolean) => void;
};
export function Uploads({ g, patch, kind, limit, loading }: Props) {
  const [message, say] = useState(""),
    [progress, set] = useState(""),
    [retry, pending] = useState<{ files: File[]; index: number } | null>(null);
  const photos = kind === "photos",
    audio = kind === "music";
  const accept = photos
    ? "image/jpeg,image/webp,image/png"
    : audio
      ? ".mp3,.wav,.m4a,.ogg"
      : ".mp4,.webm";
  const update = (i: number, values: Partial<Gift["photos"][number]>) =>
    patch({ photos: g.photos.map((p, j) => (j === i ? { ...p, ...values } : p)) });
  function move(i: number, j: number) {
    const arr = g.photos.slice();
    arr.splice(j, 0, ...arr.splice(i, 1));
    patch({ photos: arr });
  }
  async function upload(files: File[], index = -1) {
    if (!files.length || progress || !g.consent) return;
    say("");
    pending(null);
    loading(true);
    const next = g.photos.slice();
    let done = 0;
    try {
      if (index >= next.length && index >= 0) throw Error("Please select a photo again.");
      if (photos && index < 0 && next.length + files.length > limit)
        throw Error("Choose up to " + limit + " photos in total.");
      for (const f of files) {
        const count = done + 1 + " / " + files.length;
        set("Preparing " + count);
        const blob = photos ? await compress(f) : f;
        if (!photos && blob.size > (audio ? 25 : cloud ? 50 : 80) * 1048576)
          throw Error("File exceeds the size limit.");
        const { id, mime } = await send(blob, (n) => set("Uploading " + count + " · " + n + "%"));
        if (!mime.startsWith(photos ? "image/" : audio ? "audio/" : "video/"))
          throw Error("Check the file type and try again.");
        if (photos) {
          if (index >= 0) next[index] = { ...next[index]!, id };
          else next.push({ id, caption: "", date: "", focus: 50 });
          patch({ photos: next.slice() });
        } else
          patch(
            audio ? { music: id, musicName: f.name, start: 0 } : { video: id, videoName: f.name },
          );
        done++;
      }
    } catch (e) {
      say(errorText(e));
      pending({ files: files.slice(done), index });
    } finally {
      loading(false);
      set("");
    }
  }
  const pick = (index = -1) => (
    <label
      className={index < 0 ? "drop" : "replace"}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void upload(
          Array.from(e.dataTransfer.files).slice(0, photos && index < 0 ? undefined : 1),
          index,
        );
      }}
    >
      {index < 0 ? (
        <>
          <UploadCloud />
          {photos
            ? "Add photos · up to " + limit
            : audio
              ? "Choose or replace music"
              : "Choose or replace video"}
          <small>
            {photos
              ? "JPEG, PNG or WebP"
              : "Drop a file here · " +
                (audio
                  ? "MP3, WAV, M4A or OGG up to 25 MB"
                  : cloud
                    ? "MP4 or WebM up to 50 MB"
                    : "MP4 or WebM up to 80 MB")}
          </small>
        </>
      ) : (
        "Replace"
      )}
      <input
        className="sr-only"
        type="file"
        accept={accept}
        multiple={photos && index < 0}
        onChange={(e) => {
          void upload(Array.from(e.target.files || []), index);
          e.target.value = "";
        }}
      />
    </label>
  );
  return (
    <fieldset className="stack" disabled={!!progress}>
      <label>
        <input
          type="checkbox"
          checked={g.consent}
          onChange={(e) => patch({ consent: e.target.checked })}
        />
        I have permission to use all uploaded media.
      </label>
      {g.consent ? pick() : <small>Confirm permission to enable uploads. Media is optional.</small>}
      {progress && <p role="status">{progress}</p>}
      {message && (
        <p role="alert">
          {message}{" "}
          {retry && <button onClick={() => upload(retry.files, retry.index)}>Retry</button>}
        </p>
      )}
      {photos &&
        g.photos.map((p, i) => (
          <div className="photoRow" key={p.id}>
            <img
              src={fileUrl(p.id)}
              style={{ objectPosition: "50% " + p.focus + "%" }}
              alt={"Memory " + (i + 1)}
            />
            <div className="stack">
              <input
                aria-label="Caption"
                placeholder="Add a caption"
                maxLength={180}
                value={p.caption}
                onChange={(e) => update(i, { caption: e.target.value })}
              />
              <label>
                Photo position
                <input
                  type="range"
                  value={p.focus}
                  onChange={(e) => update(i, { focus: +e.target.value })}
                />
              </label>
              {g.timeline && (
                <input
                  aria-label="Memory date"
                  type="date"
                  value={p.date}
                  onChange={(e) => update(i, { date: e.target.value })}
                />
              )}
            </div>
            <div className="actions">
              <button disabled={!i} onClick={() => move(i, 0)}>
                {i ? "Feature" : "Featured"}
              </button>
              <button disabled={!i} onClick={() => move(i, i - 1)}>
                Earlier
              </button>
              <button disabled={i === g.photos.length - 1} onClick={() => move(i, i + 1)}>
                Later
              </button>
              {g.consent && pick(i)}
              <button onClick={() => patch({ photos: g.photos.filter((x) => x.id !== p.id) })}>
                Remove
              </button>
            </div>
          </div>
        ))}
      {audio && g.music && (
        <>
          <b>{g.musicName}</b>
          <audio
            controls
            src={fileUrl(g.music)}
            onLoadedMetadata={(e) => {
              e.currentTarget.volume = g.volume;
              e.currentTarget.currentTime = g.start;
            }}
            ref={(el) => {
              if (el) el.volume = g.volume;
            }}
            loop={g.loop}
          />
          <label>
            Volume · {Math.round(g.volume * 100)}%
            <input
              type="range"
              min="0.01"
              max="1"
              step="0.01"
              value={g.volume}
              onChange={(e) => patch({ volume: +e.target.value })}
            />
          </label>
          <label>
            Start at (seconds)
            <input
              type="number"
              min={0}
              max={86400}
              value={g.start}
              onChange={(e) => {
                const a = e.target.closest("fieldset")!.querySelector("audio")!;
                const start = Math.max(
                  0,
                  Math.min(+e.target.value, Math.floor(a.duration || 86400) - 1),
                );
                a.currentTime = start;
                patch({ start });
              }}
            />
          </label>
          <label>
            <input
              type="checkbox"
              checked={g.loop}
              onChange={(e) => patch({ loop: e.target.checked })}
            />
            Loop music
          </label>
          <button onClick={() => patch({ music: "", musicName: "" })}>Remove song</button>
        </>
      )}
      {kind === "video" && g.video && (
        <>
          <b>{g.videoName}</b>
          <video controls playsInline src={fileUrl(g.video)} />
          <button onClick={() => patch({ video: "", videoName: "" })}>Remove video</button>
        </>
      )}
    </fieldset>
  );
}
