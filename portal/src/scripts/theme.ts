// Theme toggle: one delegated click handler, because the header is re-rendered
// on every navigation (ClientRouter) and a per-element listener would be bound
// to a node that no longer exists. The preference is written through store.ts so
// the next page's boot script paints the same theme.
import { getThemePref, setThemePref } from './store.ts';
import { t } from './i18n-client.ts';

type Theme = 'light' | 'dark';

function current(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

/**
 * What the theme *should* be right now: the reader's stored choice, or the OS
 * preference when they have not chosen. theme-boot.ts resolves the same thing
 * before first paint, so a hard load and a soft navigation agree.
 */
export function resolvedTheme(): Theme {
  return getThemePref() ?? (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}

/** Keeps the accessible name honest: the label says what the tap does. */
export function syncThemeToggle(): void {
  const dark = current() === 'dark';
  const label = dark ? t('theme.toLight') : t('theme.toDark');
  for (const button of document.querySelectorAll<HTMLElement>('[data-theme-toggle]')) {
    // The header icon has no visible text, so its name says what the next tap
    // does. The Settings button has a visible "Switch theme" label, so its
    // accessible name must contain that label (WCAG 2.5.3); aria-pressed
    // carries the current state.
    const settings = button.dataset.themeToggle === 'settings';
    const name = settings ? t('theme.switch') : label;
    button.setAttribute('aria-label', name);
    button.setAttribute('title', name);
    button.setAttribute('aria-pressed', dark ? 'true' : 'false');
    const glyph = button.querySelector<HTMLElement>('[data-theme-glyph]');
    if (glyph) glyph.textContent = dark ? '☀' : '☾';
  }
}

export function applyTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  setThemePref(theme);
  syncThemeToggle();
}

export function toggleTheme(): Theme {
  const next: Theme = current() === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  return next;
}

let wired = false;

export function initTheme(): void {
  syncThemeToggle();
  if (wired) return;
  wired = true;
  document.addEventListener('click', (event) => {
    const target = event.target as Element | null;
    if (!target?.closest('[data-theme-toggle]')) return;
    toggleTheme();
  });
}

initTheme();

// ClientRouter replaces <html>'s attributes with the incoming document's, and the
// incoming document was rendered without data-theme (the boot script only runs on
// a hard load). So a dark reader's theme was dropped on every soft navigation:
// the page went light while localStorage still said dark, and a reload brought
// it back. Stamp the attribute onto the document that is about to be swapped in,
// which is early enough that nothing is painted light first.
document.addEventListener('astro:before-swap', (event) => {
  const swapped = (event as Event & { newDocument?: Document }).newDocument;
  if (swapped?.documentElement) swapped.documentElement.dataset.theme = resolvedTheme();
});

// Re-applying here as well covers the paths before-swap does not see (a
// back/forward cache restore, an older browser without the event), and re-syncs
// the header's labels and glyph against the fresh DOM.
document.addEventListener('astro:page-load', () => {
  document.documentElement.dataset.theme = resolvedTheme();
  initTheme();
});
