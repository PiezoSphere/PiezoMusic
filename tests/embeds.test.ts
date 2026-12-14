import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import {
  ADS_STATUS,
  STALE_DAYS,
  auditEmbeds,
  auditProvider,
  daysBetween,
  readLedger,
  readTracks,
  todayUtcString,
} from '../tools/embeds.mjs';
import { NOTICE_OUTPUT, NOTICE_SOURCE, NOTICE_URL, emitAllNotices, emitNotices } from '../tools/notices.mjs';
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
    expect(auditEmbeds({ tracks: [embedTrack()], ledger: ledger(provider({ checkedOn: '2025-12-13' })), today: TODAY }).failures.length).toBe(1);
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

describe('the Walzer notices copy', () => {
  it('is a byte-identical copy of the vendored notices', () => {
    emitNotices();
    expect(readFileSync(NOTICE_OUTPUT, 'utf8')).toBe(readFileSync(NOTICE_SOURCE, 'utf8'));
  });

  it('is the path /credits links, so the link cannot rot', () => {
    // The page imports the constant instead of repeating the path, so the two
    // cannot drift; the literal is asserted here so a rename is a deliberate act.
    const source = readFileSync('portal/src/pages/credits.astro', 'utf8');
    expect(NOTICE_URL).toBe('/notices/walzer-THIRD_PARTY_NOTICES.txt');
    expect(source).toContain("from '../../../tools/notices.mjs'");
    expect(source).toContain('NOTICE_URL');
  });

  it("serves Walzer's own MIT licence too, from this site", () => {
    // SPEC §8/§7: a legal text the site relies on has to be readable here, not
    // behind a github.com URL that can move.
    const copied = emitAllNotices().map((file) => file.url);
    expect(copied).toContain('/notices/walzer-LICENSE.txt');
    expect(readFileSync('portal/public/notices/walzer-LICENSE.txt', 'utf8')).toMatch(/MIT License/);
    expect(readFileSync('portal/src/pages/credits.astro', 'utf8')).toContain('LICENSE_URL');
  });

  it('links no github.com address as the only source of a licence', () => {
    for (const page of ['portal/dist/credits/index.html']) {
      if (!existsSync(page)) continue;
      const html = readFileSync(page, 'utf8');
      // The vendored notices may mention upstream URLs; what must not happen is a
      // legal document being reachable only through one.
      expect(html).toContain('/notices/walzer-THIRD_PARTY_NOTICES.txt');
      expect(html).toContain('/notices/walzer-LICENSE.txt');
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
