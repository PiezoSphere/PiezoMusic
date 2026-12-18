// Keeps the mobile tab bar's aria-current in sync with query-based states.
// Static builds cannot know `?focus=search` or `?q=...` at build time, so the
// server markup is correct for plain routes and this small script corrects the
// query routes on load and back/forward navigation. No innerHTML, no inline JS.
import { clientPath, stripClientPath } from './i18n-client.ts';

function syncNavState(): void {
  const pathname = stripClientPath(window.location.pathname);
  const params = new URLSearchParams(window.location.search);
  const query = (params.get('q') ?? '').trim();
  const focusSearch = params.get('focus') === 'search';
  const searching = pathname === '/' && (focusSearch || query !== '');
  const home = pathname === '/' && !searching;
  const browse =
    pathname === '/browse/' ||
    pathname.startsWith('/browse/') ||
    pathname.startsWith('/mood/') ||
    pathname.startsWith('/track/');
  const settings = pathname === '/settings/' || pathname.startsWith('/settings/');
  const homePath = clientPath('/');
  const browsePath = clientPath('/browse/');
  const searchPath = clientPath('/?focus=search');
  const settingsPath = clientPath('/settings/');

  for (const link of document.querySelectorAll<HTMLAnchorElement>('.mobile-tabs a.tab-item')) {
    const href = link.getAttribute('href') ?? '';
    let current = false;
    if (href === homePath) current = home;
    else if (href === browsePath) current = browse;
    else if (href === searchPath || href.startsWith(`${searchPath}&`)) current = searching;
    else if (href === settingsPath) current = settings;
    if (current) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }

  // The server renders the sidebar "All music" as current on the home route;
  // on a search URL the mobile Search tab is current instead, so the desktop
  // sidebar must agree and drop it.
  const allMusic = document.querySelector<HTMLAnchorElement>('.mood-sidebar .sidebar-all');
  if (allMusic && allMusic.getAttribute('href') === homePath) {
    if (home) allMusic.setAttribute('aria-current', 'page');
    else allMusic.removeAttribute('aria-current');
  }
}

/** Preserve ?q= and #hash across equivalent locale pages; trust pages target
 *  locale home pages and deliberately do not carry a query. */
function languageHref(link: HTMLAnchorElement): void {
  const switcher = link.closest<HTMLElement>('.lang-switcher');
  if (!switcher || switcher.dataset.englishOnly === 'true') return;
  const base = link.dataset.baseHref;
  if (base) link.setAttribute('href', `${base}${window.location.search}${window.location.hash}`);
}

function syncLanguageLinks(): void {
  for (const link of document.querySelectorAll<HTMLAnchorElement>('.lang-menu a.lang-option')) languageHref(link);
}

function closeLanguageSwitcher(details: HTMLDetailsElement, restoreFocus: boolean): void {
  details.open = false;
  if (restoreFocus) details.querySelector<HTMLElement>('summary')?.focus();
}

function wireLanguageSwitcher(): void {
  const doc = document as Document & { __pmLangWired?: boolean };
  if (doc.__pmLangWired) return;
  doc.__pmLangWired = true;

  doc.addEventListener('pointerdown', (event) => {
    const target = event.target as Node | null;
    for (const details of document.querySelectorAll<HTMLDetailsElement>('details.lang-switcher[open]')) {
      if (!target || !details.contains(target)) closeLanguageSwitcher(details, false);
    }
  });

  doc.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    for (const details of document.querySelectorAll<HTMLDetailsElement>('details.lang-switcher[open]')) {
      closeLanguageSwitcher(details, true);
      event.preventDefault();
    }
  });

  // A click can follow a hash/query change made after page-load; refresh the
  // target right before the browser follows the link.
  doc.addEventListener('click', (event) => {
    const target = event.target as Element | null;
    const link = target?.closest<HTMLAnchorElement>('.lang-menu a.lang-option');
    if (link) languageHref(link);
  });
}

function syncAll(): void {
  syncNavState();
  syncLanguageLinks();
}

document.addEventListener('astro:page-load', syncAll);
window.addEventListener('popstate', syncNavState);
wireLanguageSwitcher();
if (document.readyState !== 'loading') syncAll();
