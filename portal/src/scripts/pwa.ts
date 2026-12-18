// Registers the minimal PWA service worker (portal/public/sw.js, root scope).
// Same-origin only and silent on failure: an unsupported browser or a blocked
// registration must never break navigation, playback or analytics.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
}
