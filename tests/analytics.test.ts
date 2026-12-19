import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  CF_ANALYTICS_TOKEN,
  CF_BEACON_SCRIPT_URL,
  GA_MEASUREMENT_ID,
  GA_ORIGIN,
  analyticsAllowed,
  cfAnalyticsToken,
  cfBeaconConfig,
  gtagConfig,
  gtagScriptUrl,
  measurementId,
  pageViewEvent,
} from '../portal/src/scripts/analytics-core.ts';
import {
  CF_ANALYTICS_TOKEN_PATTERN,
  CF_CONNECT_ORIGIN,
  CF_SCRIPT_ORIGIN,
  DEFAULT_CONTACT_EMAIL,
  GA_ID_PATTERN,
  analyticsCspOrigins,
  cfAnalyticsTokenFromEnv,
  cloudflareCspOrigins,
  configReport,
  contactEmailFromEnv,
  gaIdFromEnv,
  isPlaceholderEmail,
} from '../tools/config.mjs';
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

describe('the Cloudflare Web Analytics token', () => {
  const VALID_CF = ['62b47792ffe3403aa71ea054d6624e3f', '0123456789abcdef0123456789abcdef'];
  const INVALID_CF = ['', '   ', '62b47792ffe3403aa71ea054d6624e3', '62b47792ffe3403aa71ea054d6624e3ff', 'zzzz7792ffe3403aa71ea054d6624e3f', '62b47792ffe3403aa71ea054d6624e3f<br>'];

  it('accepts a 32-hex site token and keeps it verbatim', () => {
    for (const value of VALID_CF) {
      expect(cfAnalyticsToken(value), value).toBe(value);
      expect(cfAnalyticsTokenFromEnv(value), value).toBe(value);
    }
    expect(cfAnalyticsToken('  62b47792ffe3403aa71ea054d6624e3f  ')).toBe('62b47792ffe3403aa71ea054d6624e3f');
    expect(cfAnalyticsTokenFromEnv(undefined)).toBeNull();
  });

  it('rejects malformed tokens on both sides of the build', () => {
    for (const value of INVALID_CF) {
      expect(cfAnalyticsToken(value), value).toBeNull();
      expect(cfAnalyticsTokenFromEnv(value), value).toBeNull();
    }
    for (const value of [...VALID_CF, ...INVALID_CF]) {
      expect(CF_ANALYTICS_TOKEN.test(value.trim()), value).toBe(CF_ANALYTICS_TOKEN_PATTERN.test(value.trim()));
    }
  });

  it('builds the data-cf-beacon JSON from the validated token only', () => {
    expect(cfBeaconConfig(VALID_CF[0] as string)).toEqual({ token: VALID_CF[0] });
    expect(CF_BEACON_SCRIPT_URL).toBe('https://static.cloudflareinsights.com/beacon.min.js');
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

describe('the Cloudflare CSP origins follow the same switch', () => {
  it('adds nothing when the token is absent or malformed', () => {
    expect(cloudflareCspOrigins(null)).toEqual({ script: [], connect: [], img: [] });
    expect(cloudflareCspOrigins('not-a-token')).toEqual({ script: [], connect: [], img: [] });
  });

  it('allows the manual-embed beacon and its collection endpoint', () => {
    const origins = cloudflareCspOrigins('62b47792ffe3403aa71ea054d6624e3f');
    expect(origins.script).toEqual([CF_SCRIPT_ORIGIN]);
    expect(origins.connect).toEqual([CF_CONNECT_ORIGIN]);
    expect(origins.script).toEqual(['https://static.cloudflareinsights.com']);
    expect(origins.connect).toEqual(['https://cloudflareinsights.com']);
  });
});

describe('the config report covers both providers', () => {
  it('prints which providers are on and warns on a malformed Cloudflare token', () => {
    const cf = configReport({ PUBLIC_CF_ANALYTICS_TOKEN: '62b47792ffe3403aa71ea054d6624e3f', PUBLIC_CONTACT_EMAIL: 'rights@piezosphere.com' });
    expect(cf.cfToken).toBe('62b47792ffe3403aa71ea054d6624e3f');
    expect(cf.lines[0]).toContain('Cloudflare Web Analytics');
    expect(cf.warnings).toEqual([]);
    const bad = configReport({ PUBLIC_CF_ANALYTICS_TOKEN: 'bad-token' });
    expect(bad.cfToken).toBeNull();
    expect(bad.warnings.join()).toContain('PUBLIC_CF_ANALYTICS_TOKEN');
    expect(configReport({}).lines[0]).toContain('analytics off');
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

  it('discloses Cloudflare Web Analytics and its opt-outs in the Cloudflare branch', () => {
    expect(source).toContain('Cloudflare Web Analytics');
    expect(source).toContain('It does not use cookies or localStorage');
    expect(source).toContain('static.cloudflareinsights.com');
    expect(source).toContain('cloudflare.com/policies/privacy');
    expect(source).toContain('PUBLIC_CF_ANALYTICS_TOKEN');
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
