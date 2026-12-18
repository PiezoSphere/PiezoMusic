import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  GA_MEASUREMENT_ID,
  GA_ORIGIN,
  analyticsAllowed,
  gtagConfig,
  gtagScriptUrl,
  measurementId,
  pageViewEvent,
} from '../portal/src/scripts/analytics-core.ts';
import { GA_ID_PATTERN, DEFAULT_CONTACT_EMAIL, analyticsCspOrigins, contactEmailFromEnv, gaIdFromEnv, isPlaceholderEmail } from '../tools/config.mjs';
import { queryFromSearch } from '../portal/src/scripts/search-core.ts';
import { parsePm } from '../portal/src/scripts/store.ts';

/** Ids a build may see. The same list runs through both pattern definitions, so
 *  the browser-side and build-side validators cannot drift apart. */
const VALID = ['G-ABC123', 'G-ABC123XYZ', 'g-abc123xyz', '  G-1A2B3C4D5E  '];
const INVALID = ['', '   ', 'UA-12345-1', 'GTM-ABC123', 'G-', 'G-AB', 'abc123', 'G-ABC 123', 'G-ABC/123', 'G-ABC123<script>'];

describe('the GA4 measurement id', () => {
  it('accepts a G- id, upper-cased and trimmed', () => {
    expect(measurementId('G-ABC123XYZ')).toBe('G-ABC123XYZ');
    expect(measurementId(' g-abc123xyz ')).toBe('G-ABC123XYZ');
    expect(gaIdFromEnv('G-ABC123XYZ')).toBe('G-ABC123XYZ');
  });

  it('rejects everything else, on both sides of the build', () => {
    for (const value of INVALID) {
      expect(measurementId(value), value).toBeNull();
      expect(gaIdFromEnv(value), value).toBeNull();
    }
  });

  it('keeps the browser pattern and the build pattern in step', () => {
    // Two copies exist for a real reason: tools/config.mjs runs in node and
    // analytics-core.ts ships to the browser. This test is what stops them
    // drifting — a fixture both must agree on.
    for (const value of [...VALID, ...INVALID]) {
      const trimmed = value.trim().toUpperCase();
      expect(GA_MEASUREMENT_ID.test(trimmed), value).toBe(GA_ID_PATTERN.test(trimmed));
    }
  });

  it('treats undefined and null as "off", never as an id', () => {
    expect(measurementId(undefined)).toBeNull();
    expect(measurementId(null)).toBeNull();
    expect(gaIdFromEnv(undefined)).toBeNull();
  });
});

describe('the analytics opt-outs', () => {
  it('honours Do Not Track before anything else', () => {
    expect(analyticsAllowed({ doNotTrack: '1' })).toBe(false);
    expect(analyticsAllowed({ doNotTrack: '1', stored: true })).toBe(false);
  });

  it('honours the stored switch', () => {
    expect(analyticsAllowed({ stored: false })).toBe(false);
    expect(analyticsAllowed({ doNotTrack: '0', stored: false })).toBe(false);
  });

  it('falls through when no objection was stated', () => {
    expect(analyticsAllowed({})).toBe(true);
    expect(analyticsAllowed({ doNotTrack: '0' })).toBe(true);
    expect(analyticsAllowed({ doNotTrack: null, stored: undefined })).toBe(true);
    expect(analyticsAllowed({ stored: true })).toBe(true);
  });

  it('is driven by the pm record the trust pages describe', () => {
    const record = parsePm('{"v":1,"theme":"dark","analytics":false}');
    expect(record.analytics).toBe(false);
    expect(analyticsAllowed({ stored: record.analytics })).toBe(false);
    // An unknown value is dropped rather than guessed at, so it cannot opt out by
    // accident, and a string is not a boolean.
    expect(parsePm('{"v":1,"analytics":"false"}').analytics).toBeUndefined();
  });
});

describe('what a page view carries', () => {
  it('is the address and nothing else', () => {
    const event = pageViewEvent('https://piezosphere.example/track/a-track/');
    expect(Object.keys(event)).toEqual(['page_location']);
    expect(event.page_location).toBe('https://piezosphere.example/track/a-track/');
    expect(JSON.stringify(event)).not.toMatch(/title|user|id|email/i);
  });

  it('configures gtag with the automatic page view switched off', () => {
    expect(gtagConfig('G-ABC123')).toEqual({ id: 'G-ABC123', send_page_view: false });
  });

  it('builds the gtag URL from the validated id only', () => {
    expect(gtagScriptUrl('G-ABC123')).toBe(`${GA_ORIGIN}/gtag/js?id=G-ABC123`);
    expect(GA_ORIGIN).toBe('https://www.googletagmanager.com');
    expect(gtagScriptUrl('G-A B')).toBe(`${GA_ORIGIN}/gtag/js?id=G-A%20B`);
  });
});

describe('the CSP origins follow the same switch', () => {
  it('adds nothing when analytics is off', () => {
    expect(analyticsCspOrigins(null)).toEqual({ script: [], connect: [], img: [] });
    expect(analyticsCspOrigins('UA-1234')).toEqual({ script: [], connect: [], img: [] });
  });

  it('adds gtag.js to script and the collection hosts to connect', () => {
    const origins = analyticsCspOrigins('G-ABC123');
    expect(origins.script).toEqual([GA_ORIGIN]);
    expect(origins.connect).toContain('https://www.google-analytics.com');
    // The image-beacon fallback needs the same hosts in img-src (headers test).
    expect(origins.img).toContain('https://www.google-analytics.com');
  });
});

describe('the contact address', () => {
  it('ships a placeholder that cannot receive mail, and says so', () => {
    expect(DEFAULT_CONTACT_EMAIL).toBe('hello@piezosphere.example');
    expect(isPlaceholderEmail(DEFAULT_CONTACT_EMAIL)).toBe(true);
    expect(contactEmailFromEnv(undefined)).toEqual({ email: DEFAULT_CONTACT_EMAIL, placeholder: true, fellBack: false });
    expect(contactEmailFromEnv('')).toEqual({ email: DEFAULT_CONTACT_EMAIL, placeholder: true, fellBack: false });
  });

  it('accepts a real address and stops warning', () => {
    expect(contactEmailFromEnv('rights@piezosphere.com')).toEqual({
      email: 'rights@piezosphere.com',
      placeholder: false,
      fellBack: false,
    });
  });

  it('falls back instead of shipping junk', () => {
    expect(contactEmailFromEnv('not-an-address')).toEqual({
      email: DEFAULT_CONTACT_EMAIL,
      placeholder: true,
      fellBack: true,
    });
  });
});

describe('the privacy copy stays honest about the analytics build', () => {
  const source = readFileSync('portal/src/pages/privacy.astro', 'utf8');
  it('discloses Google Analytics storage/cookies in the analytics-on branch', () => {
    expect(source).toContain('Google may set its own cookies');
    expect(source).toContain('does not claim those are absent');
    expect(source).not.toContain('no ad cookies');
    expect(source).not.toContain('no cookie. The analytics script');
  });

  it('documents the ?q= search-link exception to the fetch-on-focus rule', () => {
    expect(source).toContain('/?q=rain');
    expect(source).toContain('show results immediately');
    expect(source).toContain('index is fetched on load for that page');
  });
});

describe('the search URL a SearchAction promises', () => {
  it('reads ?q= and strips anything unusable', () => {
    expect(queryFromSearch('?q=rain')).toBe('rain');
    expect(queryFromSearch('?q=%20chill%20')).toBe('chill');
    expect(queryFromSearch('')).toBe('');
    expect(queryFromSearch('?x=1')).toBe('');
    expect(queryFromSearch('?q=').length).toBe(0);
  });

  it('caps the query so a shared link cannot carry a page of text', () => {
    expect(queryFromSearch(`?q=${'a'.repeat(200)}`).length).toBe(80);
  });
});
