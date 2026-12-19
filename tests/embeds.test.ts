import { describe, expect, it } from 'vitest';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  ADS_STATUS,
  STALE_DAYS,
  allowedEmbedHosts,
  auditEmbeds,
  auditProvider,
  daysBetween,
  embedHostAllowed,
  readLedger,
  readTracks,
  registrableHost,
  todayUtcString,
} from '../tools/embeds.mjs';
import { NOTICE_FILES, NOTICE_OUTPUT, NOTICE_SOURCE, NOTICE_URL, emitAllNotices, emitNotices } from '../tools/notices.mjs';
import { ADS_ALLOWED } from '../shared/tracks.ts';

const TODAY = '2026-12-14';

/** A ledger row that passes everything; each failure below changes one field. */
function provider(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'bandcamp',
    name: 'Bandcamp',
    termsUrl: 'https://bandcamp.com/terms_of_use',
    checkedOn: '2026-12-14',
    adsAllowed: true,
    notes: 'Read by the owner.',
    ...overrides,
  };
}

function ledger(...providers: Record<string, unknown>[]): Record<string, unknown> {
  return { checkedBy: 'owner', providers: providers.length ? providers : [provider()] };
}

/** A valid embed track; the gate never reads content/tracks/ for these cases. */
function embedTrack(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    slug: 'borrowed-light',
    kind: 'embed',
    embed: { provider: 'bandcamp', url: 'https://bandcamp.com/EmbeddedPlayer/track=1' },
    ...overrides,
  };
}

function failuresOf(options: Record<string, unknown>): string {
  return auditEmbeds({ today: TODAY, ...options }).failures.join('\n');
}

describe('the embed gate', () => {
  it('passes a verified provider with a recent check date', () => {
    expect(auditEmbeds({ tracks: [embedTrack()], ledger: ledger(), today: TODAY }).failures).toEqual([]);
  });

  it('ignores walzer tracks entirely', () => {
    const result = auditEmbeds({ tracks: [{ slug: 'a', kind: 'walzer' }], ledger: ledger(), today: TODAY });
    expect(result.failures).toEqual([]);
    expect(result.embedTracks).toBe(0);
  });

  it('fails when an embed track names a provider that is not in the ledger', () => {
    const text = failuresOf({ tracks: [embedTrack({ embed: { provider: 'nope', url: 'https://x.example/e' } })] });
    expect(text).toContain('not in content/providers.json');
    expect(text).toMatch(/borrowed-light/);
  });

  it('fails when the provider is unverified', () => {
    const text = failuresOf({ tracks: [embedTrack()], ledger: ledger(provider({ adsAllowed: 'unverified' })) });
    expect(text).toContain('unverified');
    expect(text).toContain('https://bandcamp.com/terms_of_use');
    expect(text).toContain('set adsAllowed to true or false');
  });

  it('fails when the provider is marked adsAllowed: false, and says why', () => {
    const text = failuresOf({ tracks: [embedTrack()], ledger: ledger(provider({ adsAllowed: false })) });
    expect(text).toContain('adsAllowed: false');
    expect(text).toContain('SPEC §8');
  });

  it('fails when adsAllowed is any other value', () => {
    for (const value of ['yes', 1, null, undefined]) {
      const text = failuresOf({ tracks: [embedTrack()], ledger: ledger(provider({ adsAllowed: value })) });
      expect(text, String(value)).toMatch(/adsAllowed/);
    }
  });

  it('fails when the terms check is older than the limit', () => {
    const stale = '2025-12-13'; // 366 days before TODAY
    const text = failuresOf({ tracks: [embedTrack()], ledger: ledger(provider({ checkedOn: stale })) });
    expect(text).toContain('366 days ago');
    expect(text).toContain(`limit ${STALE_DAYS}`);
  });

  it('passes exactly at the limit and fails a day later', () => {
    expect(auditEmbeds({ tracks: [embedTrack()], ledger: ledger(provider({ checkedOn: '2025-12-14' })), today: TODAY }).failures).toEqual([]);
    // Stale by one day: the ledger row itself and the track that relies on it
    // both report, because an unused row is checked by the same rule below.
    const stale = auditEmbeds({ tracks: [embedTrack()], ledger: ledger(provider({ checkedOn: '2025-12-13' })), today: TODAY }).failures;
    expect(stale.length).toBeGreaterThan(0);
    expect(stale.join('\n')).toContain('366 days ago');
    expect(stale.join('\n')).toContain('is 366 days old');
  });

  it('fails when a check date is in the future (a typo is not a fresh check)', () => {
    expect(failuresOf({ tracks: [embedTrack()], ledger: ledger(provider({ checkedOn: '2027-01-01' })) })).toContain('future');
  });

  it('fails an embed track with no provider at all', () => {
    expect(failuresOf({ tracks: [embedTrack({ embed: { url: 'https://x.example/e' } })] })).toContain('without embed.provider');
  });

  it('fails a ledger that cannot vouch for anything', () => {
    expect(failuresOf({ tracks: [], ledger: { providers: [] } })).toContain('no providers');
    expect(failuresOf({ tracks: [], ledger: null })).toContain('no providers');
    expect(failuresOf({ tracks: [], ledger: { checkedBy: '', providers: [provider()] } })).toContain('checkedBy');
  });
});

describe('the embed URL is bound to its provider', () => {
  it('derives the provider host from the terms page, subdomains included', () => {
    // SoundCloud's widget is on w.soundcloud.com; that is still SoundCloud.
    expect(registrableHost('w.soundcloud.com')).toBe('soundcloud.com');
    expect(registrableHost('bandcamp.com')).toBe('bandcamp.com');
    expect(embedHostAllowed('bandcamp.com', provider())).toBe(true);
    expect(embedHostAllowed('www.bandcamp.com', provider())).toBe(true);
    expect(embedHostAllowed('w.soundcloud.com', provider({ id: 'soundcloud', termsUrl: 'https://soundcloud.com/terms-of-use' }))).toBe(true);
    expect(embedHostAllowed('evil.example', provider())).toBe(false);
    // youtube-nocookie.com is not under youtube.com, so a row names it.
    const youtube = provider({ id: 'youtube', termsUrl: 'https://www.youtube.com/t/terms' });
    expect(embedHostAllowed('www.youtube-nocookie.com', youtube)).toBe(false);
    expect(embedHostAllowed('www.youtube-nocookie.com', { ...youtube, embedHosts: ['youtube-nocookie.com'] })).toBe(true);
    expect(allowedEmbedHosts(youtube)).toContain('youtube.com');
  });

  it('fails an embed track that points the facade at another host', () => {
    const text = failuresOf({
      tracks: [embedTrack({ embed: { provider: 'bandcamp', url: 'https://evil.example/player' } })],
      ledger: ledger(),
    });
    expect(text).toContain("embed.url host evil.example is not Bandcamp's");
    expect(text).toContain('embedHosts');
  });

  it('fails a missing or non-https embed URL', () => {
    expect(failuresOf({ tracks: [embedTrack({ embed: { provider: 'bandcamp' } })], ledger: ledger() })).toContain('without embed.url');
    expect(
      failuresOf({ tracks: [embedTrack({ embed: { provider: 'bandcamp', url: 'http://bandcamp.com/e' } })], ledger: ledger() }),
    ).toContain('must be https');
  });

  it('rejects a malformed embedHosts list on the row itself', () => {
    expect(auditProvider(provider({ embedHosts: 'bandcamp.com' })).join('\n')).toContain('embedHosts must be a non-empty array');
    expect(auditProvider(provider({ embedHosts: [] })).join('\n')).toContain('embedHosts must be a non-empty array');
    expect(auditProvider(provider({ embedHosts: ['https://bandcamp.com'] })).join('\n')).toContain('lowercase host name');
  });

  it('holds every ledger row to the 365-day rule, even one no track uses', () => {
    // An unused stale row is the one nobody notices until the first track points
    // at it; SPEC §8 wants a check date, not a check date for used rows only.
    expect(failuresOf({ tracks: [], ledger: ledger(provider({ checkedOn: '2025-01-01' })) })).toMatch(/is \d+ days old \(limit 365\)/);
    expect(failuresOf({ tracks: [], ledger: ledger(provider({ checkedOn: '2025-12-14' })) })).toBe('');
  });
});

describe('ledger rows', () => {
  it('names each broken field', () => {
    expect(failuresOf({ tracks: [], ledger: ledger(provider({ id: 'Bandcamp' })) })).toContain('id must match');
    expect(failuresOf({ tracks: [], ledger: ledger(provider({ name: '  ' })) })).toContain('name must be');
    expect(failuresOf({ tracks: [], ledger: ledger(provider({ termsUrl: 'bandcamp.com/terms' })) })).toContain('termsUrl');
    expect(failuresOf({ tracks: [], ledger: ledger(provider({ termsUrl: 'http://bandcamp.com/terms' })) })).toContain('termsUrl must be https');
    expect(failuresOf({ tracks: [], ledger: ledger(provider({ checkedOn: '14-12-2026' })) })).toContain('checkedOn');
    expect(failuresOf({ tracks: [], ledger: ledger(provider({ notes: '' })) })).toContain('notes');
  });

  it('rejects a duplicate provider id', () => {
    expect(failuresOf({ tracks: [], ledger: ledger(provider(), provider()) })).toContain('duplicate provider id');
  });

  it('reports a non-object row instead of throwing', () => {
    expect(auditProvider('bandcamp')).toEqual(['providers.json[0]: not an object']);
  });

  it('daysBetween is exact and refuses junk', () => {
    expect(daysBetween('2026-12-14', '2026-12-14')).toBe(0);
    expect(daysBetween('2025-12-14', '2026-12-14')).toBe(365);
    expect(daysBetween('yesterday', '2026-12-14')).toBe(null);
    expect(daysBetween('2026-12-14', '2026-13-01')).toBe(null);
  });

  it('keeps the tool and the content model speaking the same vocabulary', () => {
    // shared/tracks.ts is what the schema and the pages read; tools/embeds.mjs is
    // what the gate enforces. A drift between them would let a value pass one and
    // fail the other, so it is a test failure.
    expect(ADS_STATUS).toEqual([...ADS_ALLOWED]);
  });
});

describe('the committed ledger and catalog', () => {
  it('passes the gate as committed', () => {
    const result = auditEmbeds({ tracks: readTracks('.'), ledger: readLedger('.'), today: todayUtcString() });
    expect(result.failures).toEqual([]);
    expect(result.providers).toBeGreaterThan(0);
  });

  it('makes no claim it did not verify: no provider is silently "true" without a note', () => {
    const providers = readLedger('.').providers as { id: string; adsAllowed: unknown; notes: string }[];
    for (const row of providers) {
      expect(row.notes.length, row.id).toBeGreaterThan(40);
      if (row.adsAllowed === true) expect(row.notes, row.id).toMatch(/verified/i);
    }
  });
});

describe('the third-party notices copy', () => {
  it('is a byte-identical copy of the vendored notices', () => {
    emitNotices();
    expect(readFileSync(NOTICE_OUTPUT, 'utf8')).toBe(readFileSync(NOTICE_SOURCE, 'utf8'));
  });

  it('is the path /credits links, so the link cannot rot', () => {
    // The page imports the constant instead of repeating the path, so the two
    // cannot drift; the literal is asserted here so a rename is a deliberate act.
    const source = readFileSync('portal/src/pages/credits.astro', 'utf8');
    expect(NOTICE_URL).toBe('/notices/third-party-notices.txt');
    expect(source).toContain("from '../../../tools/notices.mjs'");
    expect(source).toContain('NOTICE_URL');
  });

  it('serves the accompanying software licence too, from this site', () => {
    // SPEC §8/§7: a legal text the site relies on has to be readable here, not
    // behind a github.com URL that can move.
    const copied = emitAllNotices().map((file) => file.url);
    expect(copied).toContain('/notices/third-party-license.txt');
    expect(readFileSync('portal/public/notices/third-party-license.txt', 'utf8')).toMatch(/MIT License/);
    expect(readFileSync('portal/src/pages/credits.astro', 'utf8')).toContain('LICENSE_URL');
  });

  it('reads every source before writing any, so a broken checkout ships nothing', () => {
    // The nit: emitAllNotices used to copy files one at a time, so a missing
    // LICENSE left a half-updated public tree. Point the second source at a
    // missing file and prove neither output was written.
    const scratch = mkdtempSync(join(tmpdir(), 'pm-notices-'));
    const saved = NOTICE_FILES.map((file) => ({ source: file.source, output: file.output }));
    const outputs = [join(scratch, 'first.txt'), join(scratch, 'second.txt')];
    const first = NOTICE_FILES[0];
    const second = NOTICE_FILES[1];
    if (!first || !second) throw new Error('tools/notices.mjs must declare both notice files');
    try {
      first.output = outputs[0] as string;
      second.output = outputs[1] as string;
      second.source = join(scratch, 'missing-LICENSE');
      expect(() => emitAllNotices()).toThrow();
    } finally {
      NOTICE_FILES.forEach((file, index) => Object.assign(file, saved[index]));
    }
    expect(existsSync(outputs[0] as string)).toBe(false);
    expect(existsSync(outputs[1] as string)).toBe(false);
  });

  it('links no github.com address as the only source of a licence', () => {
    for (const page of ['portal/dist/credits/index.html']) {
      if (!existsSync(page)) continue;
      const html = readFileSync(page, 'utf8');
      // The vendored notices may mention upstream URLs; what must not happen is a
      // legal document being reachable only through one.
      expect(html).toContain('/notices/third-party-notices.txt');
      expect(html).toContain('/notices/third-party-license.txt');
      expect(html).toContain('/fonts/OFL-Inter.txt');
      expect(html).toContain('/fonts/OFL-ArchivoBlack.txt');
    }
  });
});

describe('built HTML', () => {
  const pages = ['portal/dist/index.html', 'portal/dist/credits/index.html', 'portal/dist/track/rain-on-the-coromandel/index.html'];

  it('carries no iframe: a third-party player is created only after a tap', () => {
    for (const page of pages) {
      if (!existsSync(page)) continue;
      const html = readFileSync(page, 'utf8');
      expect(/<iframe\b/i.test(html), page).toBe(false);
    }
  });

  it('ships no third-party origin on the home page', () => {
    if (!existsSync('portal/dist/index.html')) return;
    const html = readFileSync('portal/dist/index.html', 'utf8');
    for (const host of ['bandcamp.com', 'soundcloud.com', 'youtube.com', 'mixcloud.com']) {
      expect(html.includes(host), host).toBe(false);
    }
  });
});
