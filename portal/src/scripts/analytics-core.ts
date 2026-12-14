// The decisions behind the analytics loader, kept pure so they can be tested in
// node (the same split as search-core/search and player-state/player).
//
// SPEC §9 is the constraint that shapes all of this: "No third-party script
// before the first tap on Play". So there is no gtag.js on load, no preconnect,
// no cookie, and nothing to measure until the reader has actually started a
// track. What is left is the policy: is this measurement id real, may this reader
// be measured at all, and what exactly is sent (page views, and nothing that
// identifies a person or a track beyond the URL).

/** A GA4 measurement id. Kept in step with tools/config.mjs by
 *  tests/analytics.test.ts, which runs one fixture list through both. */
export const GA_MEASUREMENT_ID = /^G-[A-Z0-9]{4,16}$/;

/** Where gtag.js lives. Allowed by the shipped CSP only when analytics is on. */
export const GA_ORIGIN = 'https://www.googletagmanager.com';

/** `data-analytics` on <html> -> a measurement id, or null. The attribute is
 *  written by the build only when PUBLIC_GA_ID is valid; this is the second
 *  gate, so a hand-edited document cannot turn the loader on for some other id. */
export function measurementId(raw: unknown): string | null {
  const value = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  return GA_MEASUREMENT_ID.test(value) ? value : null;
}

/**
 * May this visit be measured? Two independent opt-outs, both honoured before a
 * single byte is fetched:
 *  - the browser's Do Not Track flag (`navigator.doNotTrack === '1'`);
 *  - the reader's own switch, `localStorage['pm'].analytics === false`.
 * Absent means "no objection stated", which is not the same as consent to be
 * tracked across sites: nothing here is sent to Google before a Play tap, and
 * nothing personal is sent at any point.
 */
export function analyticsAllowed({ doNotTrack, stored }: { doNotTrack?: string | null | undefined; stored?: boolean | null | undefined }): boolean {
  if (doNotTrack === '1') return false;
  if (stored === false) return false;
  return true;
}

/** The one property a page view carries. No user id, no title: the URL already
 *  says which page it was, and anything more would be a track title in Google's
 *  database for no measurement benefit. */
export function pageViewEvent(href: string): { page_location: string } {
  return { page_location: href };
}

/** gtag.js URL for an id. Only ever built from a validated measurement id. */
export function gtagScriptUrl(id: string): string {
  return `${GA_ORIGIN}/gtag/js?id=${encodeURIComponent(id)}`;
}

/**
 * The gtag config call. `send_page_view: false` is deliberate: the automatic
 * page view fires when the config call runs, which for a soft navigation would
 * double-count against the explicit event the loader sends.
 */
export function gtagConfig(id: string): { id: string; send_page_view: false } {
  return { id, send_page_view: false };
}
