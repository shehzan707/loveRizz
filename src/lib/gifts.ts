import { z } from "zod";
export const occasions = [
  "Birthday",
  "Anniversary",
  "Romance",
  "Friendship",
  "Thank You",
  "Just Because",
  "Proposal",
  "Valentine’s Day",
  "Family",
  "Apology",
  "Long Distance",
  "Custom",
];
export const themes = ["Blush Pink", "Ivory White", "Lavender", "Soft Peach", "Romantic Red"];
export const accents = ["#782b43", "#98465e", "#6c427b", "#935132", "#92242d"];
export const maxPhotos = 20;
const short = z.string().max(180).default("");
const flag = z.boolean().default(false);
const media = z
  .string()
  .regex(/^[a-f0-9]{32}$|^$/)
  .default("");
const note = z.string().max(1600).default("");
const photo = z.object({
  id: media,
  caption: short,
  date: short,
  focus: z.number().min(0).max(100).default(50),
});
export const schema = z.object({
  occasion: short,
  custom: short,
  title: short,
  to: short,
  from: short,
  nickname: short,
  date: short,
  opening: short,
  welcome: short,
  intro: note,
  signature: short,
  message: note,
  letter: z.string().max(12000).default(""),
  closing: note,
  photos: z.array(photo).max(maxPhotos).default([]),
  timeline: flag,
  music: media,
  musicName: z.string().max(300).default(""),
  volume: z.number().min(0).max(1).default(0.55),
  loop: z.boolean().default(true),
  start: z.number().min(0).max(86400).default(0),
  video: media,
  videoName: z.string().max(300).default(""),
  videoHeading: short,
  consent: flag,
  locked: z.boolean().default(true),
  hint: short,
  theme: z.number().int().min(0).max(4).default(0),
  accent: z.number().int().min(0).max(4).default(0),
  classic: flag,
  ivory: flag,
  gentle: flag,
  illustration: z.boolean().default(true),
  candles: flag,
  reasons: note,
  secret: flag,
  bouquet: flag,
});
export type Gift = z.infer<typeof schema>;
export type Cover = Pick<
  Gift,
  | "opening"
  | "welcome"
  | "intro"
  | "hint"
  | "locked"
  | "theme"
  | "accent"
  | "classic"
  | "ivory"
  | "gentle"
  | "illustration"
>;
export function greeting(g: Gift) {
  const who = g.to.trim() ? ", " + g.to.trim() : "";
  const suggestion =
    [
      "Happy Birthday",
      "Happy Anniversary",
      "From me to you",
      "To my favourite friend",
      "Thank you",
      "Just because",
      "A question for you",
      "Happy Valentine’s Day",
      "For my family",
      "I’m sorry",
      "Across the miles",
      g.custom,
    ][occasions.indexOf(g.occasion)] || "For you";
  return (
    suggestion +
    (["Birthday", "Anniversary", "Thank You", "Valentine’s Day"].includes(g.occasion) ? who : "")
  );
}
export function cover(g: Gift): Cover {
  const {
    opening,
    welcome,
    intro,
    hint,
    locked,
    theme,
    accent,
    classic,
    ivory,
    gentle,
    illustration,
  } = g;
  return {
    opening: opening || "For you" + (g.to ? ", " + g.to : ""),
    welcome: welcome || greeting(g),
    intro,
    hint: locked ? hint : "",
    locked,
    theme,
    accent,
    classic,
    ivory,
    gentle,
    illustration,
  };
}
export type RecordInfo = {
  id: string;
  gift: Gift;
  created: number;
  updated: number;
  status: "Published" | "Draft" | "Archived";
  hasPin: boolean;
  liveTo: string;
  opens: number;
};
export type User = { id: string; email: string; admin: boolean };
export const assets = (g: Gift) => [...g.photos.map((p) => p.id), g.music, g.video].filter(Boolean);
export const urlFor = (id: string) => location.origin + "/gift/" + id;
export const fileUrl = (id: string, giftId = "") =>
  id.startsWith("/") ? id : "/api/file/" + id + (giftId ? "?gift=" + giftId : "");
export function validate(g: Gift, hasPin: boolean) {
  if (!g.occasion || (g.occasion === "Custom" && !g.custom.trim())) return "Choose an occasion.";
  if (!g.to.trim() || !g.from.trim()) return "Add the recipient and sender names.";
  if (![g.message, g.letter, g.closing, g.reasons].some((v) => v.trim()) && !assets(g).length)
    return "Add a private message or some media.";
  if (g.locked && !hasPin) return "Set and confirm a four-digit passkey.";
  if (assets(g).length && !g.consent) return "Confirm permission to use the uploaded files.";
  return "";
}
export async function api<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(
    "/api/" + path,
    body === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const data = await res.json().catch(() => {
    throw Error("The gift service is unavailable. Please try again.");
  });
  if (!res.ok) throw Error(data.error || "Please try again.");
  return data;
}
export const errorText = (e: unknown) => (e instanceof Error ? e.message : "Please try again.");
