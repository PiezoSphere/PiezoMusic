#!/usr/bin/env node
// Public build-time configuration: the two values the pages and the generated
// `_headers` both have to agree on, read from the environment in exactly one
// place so they cannot drift.
//
//   PUBLIC_GA_ID         GA4 measurement id (`G-XXXXXXX`). Unset or malformed
//                        means analytics is OFF: no script tag, no data
//                        attribute, no CSP allowance, no third-party origin.
//   PUBLIC_CONTACT_EMAIL the address on /takedown, /privacy and /credits. The
//                        default is a `.example` address (RFC 2606 reserves the
//                        TLD, so mail to it can never arrive anywhere), and this
//                        CLI prints a WARNING while it is still in place, so a
//                        launch cannot silently ship a dead address.
//
// Deliberately plain JavaScript, like the other tools: `npm run build` imports
// this module from the .astro pages, and tools/headers.mjs imports it from node.
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** A GA4 measurement id. GA4 ids are `G-` plus an uppercase alphanumeric id;
 *  a bare `UA-` id (universal analytics, dead since 2023) or a container id
 *  `GTM-` is not one, and pretending it is would ship a script that loads and
 *  measures nothing. */
export const GA_ID_PATTERN = /^G-[A-Z0-9]{4,16}$/;

/** Where gtag.js is fetched from, once the reader has pressed Play. */
export const GA_SCRIPT_ORIGIN = 'https://www.googletagmanager.com';

/** Where GA4 posts the measurement hits (`/g/collect`). `region1` is the EU
 *  endpoint; both are listed so a build is not accidentally EU-broken. The
 *  wildcard is Google's own guidance: a property can be routed to any regional
 *  subdomain, and a hit to a host the policy does not name is a lost hit plus a
 *  console violation. */
export const GA_COLLECT_ORIGINS = Object.freeze([
  'https://www.google-analytics.com',
  'https://region1.google-analytics.com',
  'https://*.analytics.google.com',
]);

/** RFC 2606 reserved domain: mail to it cannot be delivered, which is what makes
 *  it a safe placeholder instead of a silent black hole on a real domain. */
export const DEFAULT_CONTACT_EMAIL = 'hello@piezosphere.example';
export const PLACEHOLDER_DOMAIN_SUFFIX = '.example';

/**
 * `PUBLIC_GA_ID` -> a measurement id, or null when analytics is off.
 * Uppercases (GA ids are uppercase and a lowercase paste is a typo, not a
 * different account) and rejects everything that is not a GA4 id.
 */
export function gaIdFromEnv(raw) {
  const value = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  return GA_ID_PATTERN.test(value) ? value : null;
}

/**
 * The origins the shipped CSP has to allow for analytics, or empty lists when
 * analytics is off — an unset id must not widen `script-src` by one host.
 */
export function analyticsCspOrigins(measurementId) {
  const id = gaIdFromEnv(measurementId);
  if (!id) return { script: [], connect: [], img: [] };
  // gtag.js fetches its own configuration from the same host it was loaded
  // from, so it is a connect target as well as a script target. The collection
  // hosts also belong in img-src: when sendBeacon/fetch is unavailable gtag4
  // falls back to a 1x1 image beacon, and the ad/conversion pings are images.
  return {
    script: [GA_SCRIPT_ORIGIN],
    connect: [GA_SCRIPT_ORIGIN, ...GA_COLLECT_ORIGINS],
    img: [...GA_COLLECT_ORIGINS, GA_SCRIPT_ORIGIN],
  };
}

/** True while the address is the shipped placeholder (or blank). */
export function isPlaceholderEmail(email) {
  const value = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!value) return true;
  const domain = value.slice(value.lastIndexOf('@') + 1);
  return domain === '' || domain.endsWith(PLACEHOLDER_DOMAIN_SUFFIX);
}

/** `PUBLIC_CONTACT_EMAIL` -> { email, placeholder }. A malformed value falls
 *  back to the placeholder (and therefore warns) rather than shipping junk. */
export function contactEmailFromEnv(raw) {
  const value = typeof raw === 'string' ? raw.trim() : '';
  const valid = /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(value);
  if (!valid) return { email: DEFAULT_CONTACT_EMAIL, placeholder: true, fellBack: Boolean(value) };
  return { email: value, placeholder: isPlaceholderEmail(value), fellBack: false };
}

/**
 * What the CLI prints, and what CI logs: the resolved configuration plus one
 * WARNING per value that is still a placeholder. Never fails the build — a check
 * build has no real email by design, and Docs/TODO.md carries the launch item.
 */
export function configReport(env = process.env) {
  const gaId = gaIdFromEnv(env.PUBLIC_GA_ID);
  const contact = contactEmailFromEnv(env.PUBLIC_CONTACT_EMAIL);
  const lines = [
    `config: analytics ${gaId ? `on (${gaId})` : 'off (PUBLIC_GA_ID unset or not a G- id)'}`,
    `config: contact email ${contact.email}`,
  ];
  const warnings = [];
  if (contact.placeholder) {
    warnings.push(
      `WARNING contact email is the placeholder ${DEFAULT_CONTACT_EMAIL} — set PUBLIC_CONTACT_EMAIL before launch ` +
        '(Docs/TODO.md, Docs/DEPLOY.md §3). Reports sent to it go nowhere.',
    );
  }
  if (env.PUBLIC_GA_ID && !gaId) {
    warnings.push(`WARNING PUBLIC_GA_ID is set but is not a GA4 measurement id (expected G-XXXXXXX); analytics stays off`);
  }
  return { gaId, contact, lines, warnings };
}

function main() {
  const { lines, warnings } = configReport();
  for (const line of lines) console.log(line);
  for (const warning of warnings) console.log(warning);
}

// Imported by portal/src/layouts/Base.astro and tools/headers.mjs; only a direct
// invocation prints.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
