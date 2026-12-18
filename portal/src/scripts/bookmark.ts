// Bookmark prompt: show once per browser session on a first visit, then keep
// out of the way once dismissed. The dismissal lives in the same validated `pm`
// record as the theme preference, so it survives hard loads and soft navigation.
import { readPm, writePm } from './store.ts';

const SHOW_DELAY_MS = 1800;
const SEEN_KEY = 'pm.bookmark-seen';

let timer: number | undefined;

function promptElement(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-bookmark-prompt]');
}

function seenThisSession(): boolean {
  try {
    return sessionStorage.getItem(SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

function markSeen(): void {
  try {
    sessionStorage.setItem(SEEN_KEY, '1');
  } catch {
    /* private mode: still show the prompt in this document */
  }
}

function schedulePrompt(): void {
  if (timer !== undefined) window.clearTimeout(timer);
  const element = promptElement();
  if (!element) return;
  if (readPm().bookmarkDismissed || seenThisSession()) {
    element.hidden = true;
    return;
  }
  timer = window.setTimeout(() => {
    const current = promptElement();
    if (!current || readPm().bookmarkDismissed) return;
    // On mobile the install prompt owns the first nudge; let it land alone.
    if (document.documentElement.dataset.activePrompt === 'install') return;
    markSeen();
    current.hidden = false;
  }, SHOW_DELAY_MS);
}

function dismissPrompt(): void {
  if (timer !== undefined) {
    window.clearTimeout(timer);
    timer = undefined;
  }
  const record = readPm();
  record.bookmarkDismissed = true;
  writePm(record);
  for (const element of document.querySelectorAll<HTMLElement>('[data-bookmark-prompt]')) {
    element.hidden = true;
  }
}

document.addEventListener('click', (event) => {
  const target = event.target as Element | null;
  if (!target?.closest('[data-bookmark-dismiss]')) return;
  event.preventDefault();
  dismissPrompt();
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  const element = promptElement();
  if (!element || element.hidden) return;
  event.preventDefault();
  dismissPrompt();
});

document.addEventListener('astro:page-load', schedulePrompt);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedulePrompt);
else schedulePrompt();
