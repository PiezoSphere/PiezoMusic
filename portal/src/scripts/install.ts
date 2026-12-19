// Mobile install prompt:
// - Android Chrome/Edge/Samsung: uses the deferred `beforeinstallprompt` event.
// - iOS Safari (and iOS browsers): explains Share -> Add to Home Screen, since
//   iOS has no programmatic install prompt.
// Hidden on desktop, installed (standalone) launches and in-app webviews.
// Choosing Not now snoozes the prompt for 14 days in the shared `pm` record;
// installing clears the snooze so an uninstalled app is offered again.
import { readPm, writePm } from './store.ts';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000;
const PROMPT_DELAY_MS = 1800;
const SEEN_KEY = 'pm.install-seen';

let deferred: BeforeInstallPromptEvent | null = null;
let timer: number | undefined;

function wasSnoozed(): boolean {
  const timestamp = readPm().installSnoozedAt;
  if (typeof timestamp !== 'number' || !Number.isFinite(timestamp)) return false;
  return Date.now() - timestamp < SNOOZE_MS;
}

function markSnoozed(): void {
  const record = readPm();
  record.installSnoozedAt = Date.now();
  writePm(record);
}

/** Installing is the opposite of a dismissal: drop any stale snooze so an
 *  uninstall starts fresh with no hidden 14-day timer. */
function clearSnoozed(): void {
  const record = readPm();
  if (record.installSnoozedAt === undefined) return;
  delete record.installSnoozedAt;
  writePm(record);
}

function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    document.referrer.startsWith('android-app://')
  );
}

function isIOS(): boolean {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  // iPadOS 13+ reports a desktop Mac user agent but exposes touch points.
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

function isMobileDevice(): boolean {
  const ua = navigator.userAgent || '';
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(ua)) return true;
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

function isInAppBrowser(): boolean {
  const ua = navigator.userAgent || '';
  return /FBAN|FBAV|FB_IAB|Instagram|Line\/|WhatsApp|WeChat|MicroMessenger|TikTok|musical_ly/i.test(ua);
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

function promptElement(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-install-prompt]');
}

function hidePrompt(): void {
  if (timer !== undefined) {
    window.clearTimeout(timer);
    timer = undefined;
  }
  for (const element of document.querySelectorAll<HTMLElement>('[data-install-prompt]')) {
    element.hidden = true;
  }
  delete document.documentElement.dataset.activePrompt;
}

function showPrompt(): void {
  const element = promptElement();
  if (!element || wasSnoozed() || isStandalone()) return;
  markSeen();
  // The install prompt takes priority over the bookmark nudge; never stack two
  // fixed cards on a phone screen.
  for (const bookmark of document.querySelectorAll<HTMLElement>('[data-bookmark-prompt]')) {
    bookmark.hidden = true;
  }
  document.documentElement.dataset.activePrompt = 'install';
  element.hidden = false;
}

function schedulePrompt(): void {
  if (timer !== undefined) window.clearTimeout(timer);
  const element = promptElement();
  if (!element) return;
  if (isStandalone() || wasSnoozed() || !isMobileDevice() || isInAppBrowser() || seenThisSession()) {
    element.hidden = true;
    delete document.documentElement.dataset.activePrompt;
    return;
  }

  const android = deferred !== null;
  const ios = !android && isIOS();
  if (!android && !ios) {
    element.hidden = true;
    delete document.documentElement.dataset.activePrompt;
    return;
  }

  const textEl = element.querySelector<HTMLElement>('[data-install-text]');
  const stepsEl = element.querySelector<HTMLElement>('[data-install-steps]');
  const acceptBtn = element.querySelector<HTMLElement>('[data-install-accept]');
  if (android) {
    if (acceptBtn) acceptBtn.hidden = false;
    if (textEl) textEl.textContent = element.dataset.installTextAndroid ?? '';
    if (stepsEl) stepsEl.hidden = true;
  } else {
    if (acceptBtn) acceptBtn.hidden = true;
    if (textEl) textEl.textContent = element.dataset.installTextIos ?? '';
    if (stepsEl) stepsEl.hidden = false;
  }
  document.documentElement.dataset.activePrompt = 'install';
  timer = window.setTimeout(showPrompt, PROMPT_DELAY_MS);
}

function accept(): void {
  if (!deferred) return;
  const pending = deferred;
  deferred = null;
  void (async () => {
    try {
      await pending.prompt();
      const choice = await pending.userChoice;
      // Only cancelling the native dialog is a dismissal. A completed install
      // must not leave a 14-day snooze behind: uninstalling the app later should
      // let the reader install it again.
      if (choice.outcome === 'dismissed') markSnoozed();
      hidePrompt();
    } catch {
      hidePrompt();
    }
  })();
}

function dismiss(): void {
  markSnoozed();
  hidePrompt();
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  if (isStandalone() || wasSnoozed()) return;
  deferred = event as BeforeInstallPromptEvent;
  schedulePrompt();
});

window.addEventListener('appinstalled', () => {
  clearSnoozed();
  deferred = null;
  hidePrompt();
});

document.addEventListener('click', (event) => {
  const target = event.target as Element | null;
  if (target?.closest('[data-install-accept]')) {
    event.preventDefault();
    accept();
    return;
  }
  if (target?.closest('[data-install-dismiss]')) {
    event.preventDefault();
    dismiss();
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  const element = promptElement();
  if (!element || element.hidden) return;
  event.preventDefault();
  dismiss();
});

document.addEventListener('astro:page-load', schedulePrompt);
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedulePrompt);
else schedulePrompt();
