// Embed facade (ADR-011, SPEC §9): a third-party player is created ONLY after the
// reader taps. Nothing here runs on load, so a track page with an embed makes no
// third-party request until the tap — no iframe in the initial HTML either, which
// is what keeps the CSP, the Lighthouse score and the "nothing requested before
// the first tap" rule true.
//
// The iframe is built with createElement and attributes set one by one: no
// innerHTML (banned by lint and by the CSP), and no string of HTML to get wrong.
const ALLOW = 'autoplay; encrypted-media; fullscreen; picture-in-picture';

const LOADING = 'Loading the player…';
const FAILED = "This player didn't load. Check your connection, then tap Play.";

interface Facade {
  button: HTMLButtonElement;
  frame: HTMLElement;
  status: HTMLElement;
  providerName: string;
  url: string;
  title: string;
}

function facadeOf(button: HTMLButtonElement): Facade | null {
  const host = button.closest<HTMLElement>('[data-embed]');
  if (!host) return null;
  const frame = host.querySelector<HTMLElement>('[data-embed-frame]');
  const status = host.querySelector<HTMLElement>('[data-embed-status]');
  const url = host.dataset.url ?? '';
  const providerName = host.dataset.providerName ?? '';
  const title = host.dataset.title ?? '';
  if (!frame || !status || !url || !providerName) return null;
  return { button, frame, status, providerName, url, title };
}

function build(facade: Facade): void {
  const iframe = document.createElement('iframe');
  iframe.className = 'embed-iframe';
  iframe.src = facade.url;
  iframe.title = `${facade.title} player on ${facade.providerName}`;
  // lazy: a second tap on another page must not race the first player.
  iframe.loading = 'lazy';
  // Conservative permissions: a player needs audio; nothing here needs camera,
  // microphone, geolocation or payment. Fullscreen is the player's own control.
  iframe.allow = ALLOW;
  iframe.referrerPolicy = 'strict-origin-when-cross-origin';
  iframe.setAttribute('allowfullscreen', '');

  iframe.addEventListener('load', () => {
    facade.status.textContent = '';
    // Keep the keyboard inside the player if the reader is still where they tapped.
    if (document.activeElement === facade.button) iframe.focus();
  });
  iframe.addEventListener('error', () => {
    facade.status.textContent = FAILED;
    facade.frame.replaceChildren();
    facade.button.hidden = false;
    facade.button.focus();
    // Clear the guard as well: the player that failed is gone, so the next tap
    // must be able to try again instead of doing nothing forever (B29).
    facade.button.dataset.mounted = 'false';
  });

  facade.frame.replaceChildren(iframe);
  facade.button.hidden = true;
  facade.status.textContent = LOADING;
}

/** One delegated listener for the whole document: the track page is replaced on
 *  every ClientRouter navigation, so per-node listeners would leak or miss. */
document.addEventListener('click', (event) => {
  const target = event.target as Element | null;
  const button = target?.closest<HTMLButtonElement>('[data-embed-play]');
  if (!button) return;
  event.preventDefault();
  // One tap, one player: a second tap must not mount a second iframe.
  if (button.dataset.mounted === 'true') return;
  button.dataset.mounted = 'true';
  const facade = facadeOf(button);
  if (!facade) {
    button.dataset.mounted = 'false';
    return;
  }
  build(facade);
});

// A side-effect-only module (the delegated listener above); `export {}` keeps it
// a module so tests can `await import()` it and tsc can type-check that import.
export {};
