// Theme toggle: one delegated click handler, because the header is re-rendered
// on every navigation (ClientRouter) and a per-element listener would be bound
// to a node that no longer exists. The preference is written through store.ts so
// the next page's boot script paints the same theme.
import { setThemePref } from './store.ts';

type Theme = 'light' | 'dark';

function current(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

/** Keeps the accessible name honest: the label says what the tap does. */
export function syncThemeToggle(): void {
  const dark = current() === 'dark';
  const label = dark ? 'Switch to light theme' : 'Switch to dark theme';
  for (const button of document.querySelectorAll<HTMLElement>('[data-theme-toggle]')) {
    button.setAttribute('aria-label', label);
    button.setAttribute('title', label);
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

// ClientRouter: the new page's header is fresh DOM, so re-sync the labels.
document.addEventListener('astro:page-load', () => {
  initTheme();
});
