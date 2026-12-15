#!/usr/bin/env node
// Catalog identity gate. A duplicate id, slug or title breaks something quietly:
// two tracks share a route (last build wins), the queue jumps to the wrong song,
// or two different songs are indistinguishable in search results. None of those
// show up as a type error, so they are checked here.
//
// Also holds the two authoring rules that are cheap to get wrong: the file name
// is the slug (SPEC §6) and the audio URL ends with that slug (so a copied JSON
// file cannot point at somebody else's mp3).
//
// The rules are an exported pure function (`auditNames`) so tests/names.test.ts
// can feed accept/reject fixtures instead of copying the CLI's regexes. The CLI
// reads content/tracks/ and prints the same lines it always has.
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const DIR = 'content/tracks';

/**
 * Audit a catalog as `[{ name, text }]` (file name and its bytes).
 *
 * `problems` is empty only when every file is readable JSON, its `slug` equals
 * the file name, and every id/slug/title is unique (case-insensitively trimmed:
 * "Slow Current" and "slow current" are the same song to a reader).
 *
 * @returns {{ problems: string[], files: number }}
 */
export function auditNames(entries) {
  const problems = [];
  const fileList = Array.isArray(entries) ? entries : [];
  const seen = { id: new Map(), slug: new Map(), title: new Map() };

  for (const entry of fileList) {
    const name = String(entry?.name ?? '');
    const slugFromFile = basename(name, '.json');
    let parsed;
    try {
      parsed = JSON.parse(String(entry?.text ?? ''));
    } catch (error) {
      problems.push(`${name}: not valid JSON (${error instanceof Error ? error.message : String(error)})`);
      continue;
    }
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      problems.push(`${name}: must be a JSON object`);
      continue;
    }

    if (parsed.slug !== slugFromFile) problems.push(`${name}: slug "${parsed.slug}" must equal the file name "${slugFromFile}"`);

    for (const [field, map] of Object.entries(seen)) {
      const value = typeof parsed[field] === 'string' ? parsed[field].trim().toLowerCase() : '';
      if (!value) {
        problems.push(`${name}: ${field} is missing`);
        continue;
      }
      const previous = map.get(value);
      if (previous) problems.push(`${name}: duplicate ${field} "${value}" (already used by ${previous})`);
      else map.set(value, name);
    }

    if (parsed.kind === 'walzer') {
      const url = parsed.audio?.url;
      if (typeof url !== 'string' || !url.endsWith(`/${slugFromFile}.mp3`)) {
        problems.push(`${name}: audio.url must end with /${slugFromFile}.mp3`);
      }
      if (!Array.isArray(parsed.tags)) problems.push(`${name}: tags must be an array`);
    }
  }

  if (fileList.length === 0) problems.push(`${DIR} holds no track JSON files — an empty catalog must not pass`);
  return { problems, files: fileList.length };
}

/** Reads the catalog as `auditNames` input, sorted by file name. */
export function readCatalog(dir = DIR) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => entry.name)
    .sort()
    .map((name) => ({ name, text: readFileSync(join(dir, name), 'utf8') }));
}

function main() {
  const { problems, files } = auditNames(readCatalog());
  if (problems.length > 0) {
    for (const problem of problems) console.log(`FAIL ${problem}`);
    console.log(`check:names FAILED (${problems.length} problem(s) in ${files} file(s))`);
    process.exit(1);
  }
  console.log(`check:names ok (${files} tracks, ids/slugs/titles unique in ${DIR})`);
  process.exit(0);
}

// Imported by tests/names.test.ts; only a direct invocation reads the catalog.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
