// Regenerates the machine-written half of content/tracks/<slug>.json and shows the diff.
//
//   node tools/music/catalog.mjs --all              (print the diff, write nothing)
//   node tools/music/catalog.mjs --all --write      (write the merged files)
//   node tools/music/catalog.mjs rain-on-the-coromandel
//
// The catalog files are the other half of the pipeline (SPEC §6): a song can be perfectly
// rendered and still be invisible because its JSON says the wrong duration. This tool owns
// the fields that follow from the render — id, slug, durationSec, audio.bytes/format,
// aiLabel, createdOn, songSource and license — and never touches the hand-written ones:
// title, mood, language and tags are kept exactly as they are, and a title is only filled
// in when the file has none.
//
// Writing is opt-in: without `--write` it prints the diff and leaves the tree alone, so it
// is safe to run in review or in CI.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { compileReport } from "./lib/compile.mjs";
import { TRACKS, mp3Path, songPath, songSlugs } from "./lib/paths.mjs";

/** Where the player expects the audio until the R2 bucket is live (ADR-002). */
const LOCAL_AUDIO_BASE = process.env.MUSIC_AUDIO_BASE ?? "http://localhost:4321/audio";

/** The licence line every generated track carries: the sample collections, not the song. */
export function licenseBlock(checkedOn) {
  return {
    type: "CC0-1.0, Unlicense and MIT sample sources; see /credits",
    sourceUrl:
      "https://github.com/DominikScholz/walzer/blob/45fb9de/THIRD_PARTY_NOTICES.txt",
    checkedOn,
  };
}

const today = () => new Date().toISOString().slice(0, 10);

function ffprobe(file) {
  const result = spawnSync(
    "ffprobe",
    ["-v", "error", "-show_format", "-show_streams", "-of", "json", file],
    { encoding: "utf8" },
  );
  if (result.status !== 0) throw new Error(`ffprobe failed on ${file}: ${result.stderr.trim()}`);
  return JSON.parse(result.stdout);
}

/** Reads the existing catalog files once: their ids, and their JSON by slug. */
export function readCatalog(dir = TRACKS) {
  const bySlug = new Map();
  const ids = [];
  if (!existsSync(dir)) return { bySlug, ids };
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".json")) continue;
    const text = readFileSync(join(dir, name), "utf8");
    try {
      const entry = JSON.parse(text);
      bySlug.set(name.slice(0, -5), entry);
      if (typeof entry.id === "string") ids.push(entry.id);
    } catch {
      // A broken file is the names gate's problem, not this tool's: leave it alone.
    }
  }
  return { bySlug, ids };
}

/** The next free `pm-NNNN` id, so a new track does not collide. */
export function nextId(used) {
  let highest = 0;
  for (const id of used) {
    const match = /^pm-(\d+)$/.exec(id);
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  return `pm-${String(highest + 1).padStart(4, "0")}`;
}

/**
 * Merges the generated fields into an existing catalog entry.
 *
 * @param {object|undefined} existing  the hand-written entry, if the file exists
 * @param {{slug: string, title: string, durationSec: number, bytes: number,
 *          createdOn: string, fallbackId: string}} generated
 */
export function mergeEntry(existing, generated) {
  const base = existing && typeof existing === "object" ? existing : {};
  const entry = {
    id: typeof base.id === "string" && base.id.trim() ? base.id : generated.fallbackId,
    slug: generated.slug,
    title:
      typeof base.title === "string" && base.title.trim() ? base.title : generated.title,
    mood: typeof base.mood === "string" ? base.mood : "chill",
    language: typeof base.language === "string" ? base.language : "en",
    tags: Array.isArray(base.tags) ? base.tags : [],
    durationSec: generated.durationSec,
    kind: "walzer",
    audio: {
      url:
        typeof base.audio?.url === "string" && base.audio.url.endsWith(`/${generated.slug}.mp3`)
          ? base.audio.url
          : `${LOCAL_AUDIO_BASE}/${generated.slug}.mp3`,
      bytes: generated.bytes,
      format: "mp3",
    },
    license: licenseBlock(
      typeof base.license?.checkedOn === "string" ? base.license.checkedOn : generated.createdOn,
    ),
    songSource: `songs/${generated.slug}.music.js`,
    aiLabel: true,
    createdOn:
      typeof base.createdOn === "string" && base.createdOn.trim()
        ? base.createdOn
        : generated.createdOn,
  };
  // Anything else the owner wrote stays where it is, after the generated fields.
  for (const [key, value] of Object.entries(base))
    if (!(key in entry)) entry[key] = value;
  return entry;
}

/** A minimal line diff of two pretty-printed JSON documents, for review. */
export function diffLines(before, after) {
  const a = before === null ? [] : before.split("\n");
  const b = after.split("\n");
  const rows = [];
  // Longest common subsequence over lines (catalogs are small).
  const table = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      rows.push(`  ${a[i]}`);
      i++;
      j++;
    } else if (table[i + 1][j] >= table[i][j + 1]) rows.push(`- ${a[i++]}`);
    else rows.push(`+ ${b[j++]}`);
  }
  while (i < a.length) rows.push(`- ${a[i++]}`);
  while (j < b.length) rows.push(`+ ${b[j++]}`);
  return rows.join("\n");
}

/** The plan for one song: its entry, the current text, and the diff. */
export function planSong(slug, catalog) {
  const file = songPath(slug);
  const mp3 = mp3Path(slug);
  if (!existsSync(mp3))
    return { slug, ok: false, problem: `no ${mp3}: render the song first` };
  const report = compileReport(file);
  if (!report.ok) return { slug, ok: false, problem: `does not compile: ${report.error}` };
  const probe = ffprobe(mp3);
  // Whole seconds, the unit the catalog uses for display ("3:12").
  const durationSec = Math.round(Number(probe.format.duration));
  const existing = catalog.bySlug.get(slug);
  const entry = mergeEntry(existing, {
    slug,
    title: report.title || slug,
    durationSec,
    bytes: Number(probe.format.size),
    createdOn: today(),
    fallbackId: nextId(catalog.ids),
  });
  // What the entry had to fill in from a default, because nothing hand-written was there.
  const assumed = [];
  if (!existing || typeof existing.mood !== "string") assumed.push("mood (chill)");
  if (!existing || typeof existing.language !== "string") assumed.push("language (en)");
  if (!existing || !Array.isArray(existing.tags)) assumed.push("tags ([])");
  const before = existing ? `${JSON.stringify(existing, null, 2)}\n` : null;
  const after = `${JSON.stringify(entry, null, 2)}\n`;
  return {
    slug,
    ok: true,
    entry,
    before,
    after,
    changed: before !== after,
    diff: before === after ? "" : diffLines(before, after),
    isNew: !existing,
    assumed,
  };
}

const isMain =
  process.argv[1] !== undefined && import.meta.url === (await import("node:url")).pathToFileURL(process.argv[1]).href;

if (isMain) {
  const args = process.argv.slice(2);
  const write = args.includes("--write");
  const all = args.includes("--all");
  const json = args.includes("--json");
  const slugs = args.filter((arg) => !arg.startsWith("--"));
  const unknown = args.filter((arg) => arg.startsWith("--") && !["--all", "--write", "--json"].includes(arg));
  if (unknown.length || (!all && !slugs.length)) {
    console.error("usage: node tools/music/catalog.mjs <slug> [<slug> …] | --all [--write] [--json]");
    process.exit(2);
  }
  const catalog = readCatalog();
  const targets = all ? songSlugs() : slugs;
  const plans = targets.map((slug) => {
    const plan = planSong(slug, catalog);
    // Reserve the id straight away, so the next new file in this run gets the next one.
    if (plan.ok && plan.isNew) catalog.ids.push(plan.entry.id);
    return plan;
  });
  let failed = false;
  for (const plan of plans) {
    if (!plan.ok) {
      failed = true;
      if (!json) console.log(`${plan.slug}: ${plan.problem}`);
      continue;
    }
    if (json) continue;
    if (!plan.changed) {
      console.log(`${plan.slug}: content/tracks/${plan.slug}.json is up to date`);
      continue;
    }
    console.log(
      `\n${plan.slug}: ${plan.isNew ? "new file" : "changes"} → content/tracks/${plan.slug}.json` +
        (write ? " (writing)" : " (dry run, add --write)"),
    );
    console.log(plan.diff);
    if (plan.assumed.length)
      console.log(
        `\n   set by hand before committing: ${plan.assumed.join(", ")}` +
          (plan.isNew ? ", title" : ""),
      );
  }
  if (write) {
    for (const plan of plans) {
      if (!plan.ok || !plan.changed) continue;
      writeFileSync(join(TRACKS, `${plan.slug}.json`), plan.after);
    }
  }
  if (json) console.log(JSON.stringify({ ok: !failed, plans }, null, 2));
  process.exit(failed ? 1 : 0);
}
