// Measurement loaders for Google Analytics 4 and Cloudflare Web Analytics. These
// are the only third-party scripts this site can ever load, and only after the
// reader has pressed Play (SPEC §9).
//
// The build includes this module only when PUBLIC_GA_ID is a real GA4 id and/or
// PUBLIC_CF_ANALYTICS_TOKEN is a valid Cloudflare site token: with both unset
// there is no <script> for it in the HTML at all, no data attribute, and the
// shipped CSP stays `script-src 'self'`. When enabled, this file is the one local
// script in the page — and on load it fetches nothing. It registers two listeners
// and waits.
//
// On the first real Play tap (the audio element's own `play` event, or a tap on an
// embed facade) it injects the configured provider script(s): gtag.js gets one
// `page_view` then one per ClientRouter navigation through `astro:page-load`;
// Cloudflare's beacon handles SPA route changes itself. Before that moment there
// is no third-party script, no cookie and no request to either provider.
//
// The state lives on `document`, not in this module: after a ClientRouter swap
// Astro re-executes the script, and a module-scoped flag would be reset while the
// tag it is supposed to guard is still live.
import { readPm } from './store.ts';
import {
  CF_BEACON_SCRIPT_URL,
  analyticsAllowed,
  cfAnalyticsToken,
  cfBeaconConfig,
  gtagConfig,
  gtagScriptUrl,
  measurementId,
  pageViewEvent,
} from './analytics-core.ts';

interface AnalyticsDocument extends Document {
  __pmAnalytics?: { started: boolean; hooked: boolean; listening: boolean };
}

interface AnalyticsWindow extends Window {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
}

const doc = document as AnalyticsDocument;
const win = window as AnalyticsWindow;

function state(): { started: boolean; hooked: boolean; listening: boolean } {
  doc.__pmAnalytics ??= { started: false, hooked: false, listening: false };
  return doc.__pmAnalytics;
}

/** The browser's Do Not Track flag, from whichever spelling it exposes. */
function doNotTrackFlag(): string | null {
  const nav = navigator as Navigator & { msDoNotTrack?: string };
  const legacy = (window as Window & { doNotTrack?: string }).doNotTrack;
  return navigator.doNotTrack ?? legacy ?? nav.msDoNotTrack ?? null;
}

/** The measurement id the build wrote, or null (GA off in this build). */
function currentId(): string | null {
  return measurementId(document.documentElement.dataset.analytics);
}

/** The Cloudflare Web Analytics token, or null (CF analytics off in this build). */
function currentCfToken(): string | null {
  return cfAnalyticsToken(document.documentElement.dataset.cfAnalytics);
}

/** gtag.js reads an entry the same way GTM does: a sequence of values, which the
 *  official snippet supplies as its `arguments` object. An array is the same
 *  sequence and is what the queue processing expects for the array form. */
function gtag(...args: unknown[]): void {
  // `??=` is not enough: an extension or a consent blocker can set dataLayer to
  // something that is not an array, and pushing to it would throw inside the
  // `play` capture handler, taking the config and the page view with it.
  if (!Array.isArray(win.dataLayer)) win.dataLayer = [];
  win.dataLayer.push(args);
}

function sendPageView(): void {
  if (!state().started) return;
  gtag('event', 'page_view', pageViewEvent(window.location.href));
}

/** Adds the per-navigation page view, once, and only after gtag is live. */
function hookNavigations(): void {
  const current = state();
  if (current.hooked) return;
  current.hooked = true;
  // ClientRouter fires this after the first load and after every soft navigation.
  // Listening any earlier would count a page the reader never played anything on.
  doc.addEventListener('astro:page-load', sendPageView);
}

/** Injects gtag.js; called once from start() after a real Play tap. */
function startGa(id: string): void {
  if (!Array.isArray(win.dataLayer)) win.dataLayer = [];

  const script = doc.createElement('script');
  script.async = true;
  script.src = gtagScriptUrl(id);
  doc.head.append(script);

  gtag('js', new Date());
  // send_page_view is off so the explicit event below is the only page view: a
  // config call with the default would fire one immediately and then the
  // navigation hook would fire another on the same URL.
  const config = gtagConfig(id);
  gtag('config', config.id, { send_page_view: config.send_page_view });
  sendPageView();
  hookNavigations();
}

/** Injects Cloudflare's beacon; called once from start() after a real Play tap. */
function startCloudflare(token: string): void {
  const script = doc.createElement('script');
  script.type = 'module';
  script.async = true;
  script.src = CF_BEACON_SCRIPT_URL;
  script.dataset.cfBeacon = JSON.stringify(cfBeaconConfig(token));
  doc.head.append(script);
}

/** Loads the configured analytics provider(s). Runs on the first Play tap and never on load. */
function start(): void {
  const current = state();
  if (current.started) return;
  const id = currentId();
  const cf = currentCfToken();
  if (!id && !cf) return;
  if (!analyticsAllowed({ doNotTrack: doNotTrackFlag(), stored: readPm().analytics })) return;

  current.started = true;
  if (id) startGa(id);
  if (cf) startCloudflare(cf);
}

/**
 * One Play is one start. `play` does not bubble, so the listener is in the capture
 * phase: the event comes from the persistent <audio> element in Base.astro, which
 * is a child of <body>.
 */
function listen(): void {
  const current = state();
  if (current.listening) return;
  current.listening = true;

  doc.addEventListener('play', () => start(), true);
  // An embed facade is also a real Play tap, it just plays inside somebody else's
  // iframe. This listener only starts the loader: embed.ts owns the facade.
  doc.addEventListener('click', (event) => {
    const target = event.target as Element | null;
    if (target?.closest('[data-embed-play]')) start();
  });
}

listen();
