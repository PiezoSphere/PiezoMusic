// Render-blocking <head> script: sets data-theme before first paint so a dark
// reader never sees a light flash.
//
// This file is copied verbatim to portal/public/scripts/theme-boot.js by
// tools/boot.mjs, so it must stay plain JavaScript: no annotations, no types,
// no imports. tools/boot.mjs parses the emitted copy with `node --check` and
// fails the build if it is not valid JavaScript, which is what keeps the "plain
// JS" rule enforced instead of remembered.
//
// It cannot import store.ts (a module script is deferred, and a dynamic import
// here would paint the wrong theme first), so the record is parsed twice: once
// here and once in store.ts, with the same rules (v must be 1, theme must be
// light or dark, anything else falls back to the OS preference).
// `''` rather than a bare `var theme;`: this file must stay plain JavaScript
// (tools/boot.mjs copies it verbatim and `node --check`s the copy), so it cannot
// carry a type annotation, and an implicitly-typed declaration is a type error
// under the portal's strict tsconfig — which is a gate now, not an opinion. The
// empty string is falsy, so the fallback below behaves exactly as before.
var theme = '';
try {
  var raw = localStorage.getItem('pm');
  if (raw) {
    var parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.v === 1) {
      if (parsed.theme === 'light' || parsed.theme === 'dark') theme = parsed.theme;
    }
  }
} catch (error) {
  theme = '';
}
if (!theme) theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
document.documentElement.dataset.theme = theme;
