#!/usr/bin/env node
// Embed gate (ADR-011, SPEC §8): a track may only point at a provider that the
// ledger in content/providers.json says is safe to embed beside our ads.
//
// SPEC §8 allows exactly two sources, and one of them is "embeds from providers
// whose terms allow embedding next to ads, recorded in providers.json with the
// terms URL and check date". That sentence is the whole gate:
//   1. the track's provider must exist in the ledger (an id, not a display name);
//   2. its adsAllowed must be literally `true` — 'unverified' is not a pass, it is
//      the owner saying "nobody has read this yet";
//   3. the check must be recent: a terms page that was read more than 365 days ago
//      is not evidence about today's terms.
// The ledger rows themselves are checked too, so a half-filled row cannot sit
// there looking like a verified provider.
//
// The date is injected (today) so the 365-day rule is unit-testable without
// waiting a year, and the whole audit is a pure function of parsed JSON: the tests
// never write into content/tracks/ to prove a failure.
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** A terms check older than this is not evidence (SPEC §8 wants a check date). */
export const STALE_DAYS = 365;

/** The only values the ledger may carry; shared/tracks.ts holds the same list and
 *  tests/embeds.test.ts fails if the two drift. */
export const ADS_STATUS = [true, false, 'unverified'];

const PROVIDER_ID = /^[a-z0-9][a-z0-9-]{1,31}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const HTTP_URL = /^https?:\/\/[^\s"'<>]+$/;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Days between two YYYY-MM-DD dates, or null when either is not a date. */
export function daysBetween(from, to) {
  if (!DATE.test(from) || !DATE.test(to)) return null;
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((b - a) / DAY_MS);
}

/** The registrable-ish domain of a host: its last two labels. Enough for every
 *  provider in the ledger (`bandcamp.com`, `soundcloud.com`, `youtube.com`), and
 *  documented as such: a multi-part public suffix would need the PSL, and an
 *  embed host outside it is named explicitly in the row's `embedHosts`. */
export function registrableHost(host) {
  const labels = String(host ?? '').trim().toLowerCase().replace(/\.$/, '').split('.').filter(Boolean);
  return labels.length >= 2 ? labels.slice(-2).join('.') : labels.join('.');
}

/** The hosts an embed URL may name for this provider: the terms page's host,
 *  its registrable domain (so `w.soundcloud.com` is SoundCloud) and any host the
 *  row lists in `embedHosts` (for `www.youtube-nocookie.com`, which is not under
 *  `youtube.com`). */
export function allowedEmbedHosts(provider) {
  const hosts = new Set();
  let termsHost = '';
  try {
    termsHost = new URL(String(provider?.termsUrl ?? '')).hostname.toLowerCase();
  } catch {
    termsHost = '';
  }
  if (termsHost) {
    hosts.add(termsHost);
    hosts.add(registrableHost(termsHost));
  }
  if (Array.isArray(provider?.embedHosts)) {
    for (const host of provider.embedHosts) {
      if (typeof host === 'string' && host.trim()) hosts.add(host.trim().toLowerCase());
    }
  }
  return [...hosts].filter(Boolean);
}

/** True when `host` is one of the allowed hosts or a subdomain of one. */
export function embedHostAllowed(host, provider) {
  const value = String(host ?? '').trim().toLowerCase();
  if (!value) return false;
  return allowedEmbedHosts(provider).some((allowed) => value === allowed || value.endsWith(`.${allowed}`));
}

/** Problems with a single ledger row; empty means usable. */
export function auditProvider(provider, index = 0, today = todayUtcString()) {
  const problems = [];
  const where = `providers.json[${index}]`;
  if (typeof provider !== 'object' || provider === null || Array.isArray(provider)) return [`${where}: not an object`];
  const id = typeof provider.id === 'string' ? provider.id.trim() : '';
  if (!PROVIDER_ID.test(id)) problems.push(`${where}: id must match ${PROVIDER_ID}`);
  if (!id) problems.push(`${where}: id is missing`);
  else if (provider.id !== id) problems.push(`${where}: id "${provider.id}" must be the trimmed id "${id}"`);
  if (typeof provider.name !== 'string' || !provider.name.trim()) problems.push(`${where} (${id}): name must be a non-empty string`);
  if (typeof provider.termsUrl !== 'string' || !HTTP_URL.test(provider.termsUrl)) problems.push(`${where} (${id}): termsUrl must be an http(s) URL`);
  else if (!/^https:\/\//.test(provider.termsUrl)) problems.push(`${where} (${id}): termsUrl must be https`);
  if (typeof provider.checkedOn !== 'string' || !DATE.test(provider.checkedOn)) problems.push(`${where} (${id}): checkedOn must be YYYY-MM-DD`);
  else if (provider.checkedOn > today) problems.push(`${where} (${id}): checkedOn ${provider.checkedOn} is in the future`);
  if (!ADS_STATUS.includes(provider.adsAllowed)) problems.push(`${where} (${id}): adsAllowed must be true, false or "unverified"`);
  if (typeof provider.notes !== 'string' || !provider.notes.trim()) problems.push(`${where} (${id}): notes must say what was checked`);
  if (provider.embedHosts !== undefined) {
    const hosts = provider.embedHosts;
    if (!Array.isArray(hosts) || hosts.length === 0) {
      problems.push(`${where} (${id}): embedHosts must be a non-empty array of host names when present`);
    } else {
      for (const host of hosts) {
        if (typeof host !== 'string' || !/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(host) || host.includes('..')) {
          problems.push(`${where} (${id}): embedHosts entry ${JSON.stringify(host)} must be a lowercase host name (no scheme or path)`);
        }
      }
    }
  }
  // SPEC §8 wants a *fresh* check for every row, not only rows an embed track
  // happens to use: an unused row that went stale is the one nobody notices, and
  // the first track to point at it would ship on a year-old reading.
  if (typeof provider.checkedOn === 'string' && DATE.test(provider.checkedOn) && provider.checkedOn <= today) {
    const age = daysBetween(provider.checkedOn, today);
    if (age !== null && age > STALE_DAYS) {
      problems.push(
        `${where} (${id}): checkedOn ${provider.checkedOn} is ${age} days old (limit ${STALE_DAYS}) — re-read ${provider.termsUrl ?? 'the terms'} and update the date`,
      );
    }
  }
  return problems;
}

/** Today in UTC, YYYY-MM-DD: the date a check would be recorded as. */
export function todayUtcString() {
  return new Date().toISOString().slice(0, 10);
}

/** The ledger's providers array, or a failure that names the file. */
export function providersOf(ledger) {
  if (typeof ledger !== 'object' || ledger === null || Array.isArray(ledger)) return [];
  return Array.isArray(ledger.providers) ? ledger.providers : [];
}

/**
 * The gate itself. `tracks` are parsed track JSON objects, `ledger` the parsed
 * content/providers.json, `today` a YYYY-MM-DD string.
 * @returns {{failures: string[], embedTracks: number, providers: number}}
 */
export function auditEmbeds({ tracks = [], ledger = null, today = todayUtcString() } = {}) {
  const failures = [];
  const providers = providersOf(ledger);

  if (providers.length === 0) failures.push('providers.json holds no providers — an empty ledger cannot vouch for any embed');
  if (typeof ledger !== 'object' || ledger === null || typeof ledger.checkedBy !== 'string' || !ledger.checkedBy.trim()) {
    failures.push('providers.json: checkedBy must name who is responsible for the ledger');
  }

  const seen = new Map();
  providers.forEach((provider, index) => {
    for (const problem of auditProvider(provider, index, today)) failures.push(problem);
    const id = typeof provider?.id === 'string' ? provider.id : '';
    if (!id) return;
    if (seen.has(id)) failures.push(`providers.json: duplicate provider id "${id}"`);
    else seen.set(id, provider);
  });

  let embedTracks = 0;
  for (const track of tracks) {
    if (track?.kind !== 'embed') continue;
    embedTracks++;
    const slug = typeof track.slug === 'string' ? track.slug : '(no slug)';
    const providerId = typeof track.embed?.provider === 'string' ? track.embed.provider : '';
    if (!providerId) {
      failures.push(`${slug}: kind=embed without embed.provider`);
      continue;
    }
    const provider = seen.get(providerId);
    if (!provider) {
      failures.push(`${slug}: provider "${providerId}" is not in content/providers.json`);
      continue;
    }
    const name = typeof provider.name === 'string' && provider.name ? provider.name : providerId;

    // Bind the iframe URL to the provider it claims. Without this a track could
    // say `provider: bandcamp` and point the facade at any host at all, which is
    // the one thing the ledger exists to prevent.
    const embedUrl = typeof track.embed?.url === 'string' ? track.embed.url : '';
    if (!embedUrl) {
      failures.push(`${slug}: kind=embed without embed.url`);
    } else {
      let parsed = null;
      try {
        parsed = new URL(embedUrl);
      } catch {
        parsed = null;
      }
      if (!parsed) {
        failures.push(`${slug}: embed.url "${embedUrl}" is not a URL`);
      } else if (parsed.protocol !== 'https:') {
        failures.push(`${slug}: embed.url "${embedUrl}" must be https`);
      } else if (!embedHostAllowed(parsed.hostname, provider)) {
        const allowed = allowedEmbedHosts(provider).join(', ');
        failures.push(
          `${slug}: embed.url host ${parsed.hostname} is not ${name}'s (expected ${allowed || 'the terms page host'}). ` +
            'If the player really is served from another domain, add it to that row\'s "embedHosts" in content/providers.json',
        );
      }
    }

    if (provider.adsAllowed === false) {
      failures.push(`${slug}: provider "${providerId}" (${name}) is marked adsAllowed: false — its terms do not allow ads beside the player, so SPEC §8 forbids this source`);
    } else if (provider.adsAllowed === 'unverified' || provider.adsAllowed === undefined) {
      failures.push(`${slug}: provider "${providerId}" (${name}) is unverified — read ${provider.termsUrl}, then set adsAllowed to true or false in content/providers.json`);
    } else if (provider.adsAllowed !== true) {
      failures.push(`${slug}: provider "${providerId}" (${name}) has adsAllowed ${JSON.stringify(provider.adsAllowed)}; it must be true`);
    }
    const age = typeof provider.checkedOn === 'string' ? daysBetween(provider.checkedOn, today) : null;
    if (age === null) {
      failures.push(`${slug}: provider "${providerId}" has no readable checkedOn date`);
    } else if (age < 0) {
      failures.push(`${slug}: provider "${providerId}" checkedOn ${provider.checkedOn} is in the future`);
    } else if (age > STALE_DAYS) {
      failures.push(`${slug}: provider "${providerId}" was last checked ${age} days ago (limit ${STALE_DAYS}); re-read ${provider.termsUrl} and update checkedOn`);
    }
  }

  return { failures, embedTracks, providers: providers.length };
}

// ---- files -----------------------------------------------------------------
export const TRACKS_DIR = 'content/tracks';
export const LEDGER = 'content/providers.json';

export function readJson(file) {
  return JSON.parse(readFileSync(file, 'utf8'));
}

/** Track JSON in the catalog, sorted by file name (the file name is the slug). */
export function readTracks(root = '.') {
  const dir = join(root, TRACKS_DIR);
  return readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => {
      const track = readJson(join(dir, name));
      // The gate reads the slug from the file name, exactly like the build does.
      return { ...track, slug: typeof track.slug === 'string' ? track.slug : name.replace(/\.json$/, '') };
    });
}

export function readLedger(root = '.') {
  return readJson(join(root, LEDGER));
}

// ---- CLI -------------------------------------------------------------------
function main() {
  const today = todayUtcString();
  let result;
  try {
    result = auditEmbeds({ tracks: readTracks('.'), ledger: readLedger('.'), today });
  } catch (error) {
    console.log(`FAIL could not read the catalog or the ledger: ${error instanceof Error ? error.message : String(error)}`);
    console.log('check:embeds FAILED');
    process.exit(1);
  }

  if (result.failures.length) {
    for (const failure of result.failures) console.log(`FAIL ${failure}`);
    console.log(`check:embeds FAILED (${result.failures.length} problem(s); ${result.embedTracks} embed track(s), ${result.providers} provider(s))`);
    process.exit(1);
  }
  console.log(
    `check:embeds ok (${result.embedTracks} embed track(s) resolved against ${result.providers} provider(s) as of ${today}; ` +
      `an embed track ships only when its provider is adsAllowed: true and checked within ${STALE_DAYS} days)`,
  );
  process.exit(0);
}

// Imported by tests/embeds.test.ts; only a direct invocation runs the gate.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
