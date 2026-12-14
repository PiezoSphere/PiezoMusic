#!/usr/bin/env node
// Catalog identity gate. A duplicate id, slug or title breaks something quietly:
// two tracks share a route (last build wins), the queue jumps to the wrong song,
// or two different songs are indistinguishable in search results. None of those
// show up as a type error, so they are checked here.
//
// Also holds the two authoring rules that are cheap to get wrong: the file name
// is the slug (SPEC §6) and the audio URL ends with that slug (so a copied JSON
// file cannot point at somebody else's mp3).
import { readdirSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';

const DIR = 'content/tracks';
const files = readdirSync(DIR)
  .filter((name) => name.endsWith('.json'))
  .sort();

let failed = false;
const problems = [];
const seen = { id: new Map(), slug: new Map(), title: new Map() };

function report(message) {
  problems.push(message);
  failed = true;
}

for (const name of files) {
  const slugFromFile = basename(name, '.json');
  let entry;
  try {
    entry = JSON.parse(readFileSync(`${DIR}/${name}`, 'utf8'));
  } catch (error) {
    report(`${name}: not valid JSON (${error instanceof Error ? error.message : String(error)})`);
    continue;
  }

  if (entry.slug !== slugFromFile) report(`${name}: slug "${entry.slug}" must equal the file name "${slugFromFile}"`);

  for (const [field, map] of Object.entries(seen)) {
    const value = typeof entry[field] === 'string' ? entry[field].trim().toLowerCase() : '';
    if (!value) {
      report(`${name}: ${field} is missing`);
      continue;
    }
    const previous = map.get(value);
    if (previous) report(`${name}: duplicate ${field} "${value}" (already used by ${previous})`);
    else map.set(value, name);
  }

  if (entry.kind === 'walzer') {
    const url = entry.audio?.url;
    if (typeof url !== 'string' || !url.endsWith(`/${slugFromFile}.mp3`)) {
      report(`${name}: audio.url must end with /${slugFromFile}.mp3`);
    }
    if (!Array.isArray(entry.tags)) report(`${name}: tags must be an array`);
  }
}

if (files.length === 0) report(`${DIR} holds no track JSON files — an empty catalog must not pass`);

if (failed) {
  for (const problem of problems) console.log(`FAIL ${problem}`);
  console.log(`check:names FAILED (${problems.length} problem(s) in ${files.length} file(s))`);
  process.exit(1);
}
console.log(`check:names ok (${files.length} tracks, ids/slugs/titles unique in ${DIR})`);
process.exit(0);
