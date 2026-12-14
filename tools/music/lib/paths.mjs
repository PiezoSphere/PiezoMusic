// Where things live, for every tool in tools/music/.
import { readdirSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Repository root (`tools/music/lib/paths.mjs` → up three levels). */
export const ROOT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "..",
  "..",
);

export const VENDOR = join(ROOT, "vendor", "walzer");
export const SONGS = join(ROOT, "songs");
export const AUDIO_OUT = join(ROOT, "audio-out");
export const TRACKS = join(ROOT, "content", "tracks");
export const PORTAL_AUDIO = join(ROOT, "portal", "public", "audio");
/** Scratch space for WAVs (inside the vendored tree, which git ignores). */
export const WORK = join(VENDOR, "artifacts");
/** The wrapped loop WAVs the check gate reads, kept next to the mp3s. */
export const WRAPPED = join(WORK, "wrapped");
export const VENDOR_MANIFEST = join(ROOT, "tools", "music", "vendor-manifest.json");

/** The pinned upstream commit; also in vendor/walzer/VENDOR.md. */
export const UPSTREAM = {
  repo: "https://github.com/DominikScholz/walzer",
  sha: "45fb9de26cd9ab716c5fda67b9acb0ff6dddb4ea",
  short: "45fb9de",
};

/** True when the vendored tree looks installed (`npm ci` has run there). */
export function vendorInstalled() {
  return existsSync(join(VENDOR, "node_modules", ".bin", "tsx"));
}

/** Every song slug (`songs/<slug>.music.js`), sorted. */
export function songSlugs() {
  return readdirSync(SONGS)
    .filter((name) => name.endsWith(".music.js"))
    .map((name) => name.slice(0, -".music.js".length))
    .sort();
}

/** `songs/<slug>.music.js` for a slug, or the slug of the path given. */
export function songPath(slugOrPath) {
  if (slugOrPath.endsWith(".music.js") || slugOrPath.endsWith(".js"))
    return resolve(slugOrPath);
  return join(SONGS, `${slugOrPath}.music.js`);
}

/** `audio-out/<slug>.mp3`. */
export const mp3Path = (slug) => join(AUDIO_OUT, `${slug}.mp3`);
/** `vendor/walzer/artifacts/wrapped/<slug>.wav`: the wrapped loop the check gate reads. */
export const wrappedPath = (slug) => join(WRAPPED, `${slug}.wav`);
