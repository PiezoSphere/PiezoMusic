// Player wiring. One <audio> element lives in Base.astro with
// transition:persist, and every control on every page talks to it through
// delegated document listeners, because ClientRouter swaps the page body on each
// navigation and per-node listeners would point at removed nodes.
//
// State lives on the audio element itself (not in this module) for the same
// reason: a re-executed module after a view transition must find what is
// actually playing. See player-state.ts for the pure transitions.
//
// ADR-009 RISK: keeping audio alive across navigations depends on
// transition:persist surviving the swap on the target browser. It is unproven on
// iOS Safari, where a failed persist stops playback on navigation. The fallback
// named in ADR-009 is a single-page shell for the player area; nothing here
// assumes persistence, it only uses it when it happens.
import { navigate } from 'astro:transitions/client';
import {
  nextInSession,
  readManifest,
  sessionQueue,
  type QueueItem,
  type QueueManifest,
} from './queue-core.ts';
import {
  initialPlayerState,
  isPlaying,
  progressPercent,
  reduce,
  type PlayerEvent,
  type PlayerState,
  type TrackSelection,
} from './player-state.ts';
import { clientPath, localeCode, moodLabel, t } from './i18n-client.ts';

interface PlayerSlot {
  state: PlayerState;
  /** Element-level listeners are bound once per <audio> element. */
  wired: boolean;
  /** The /queue.json manifest, fetched once on the first tap. */
  manifest?: QueueManifest;
  /** The in-flight request for it, so a burst of taps shares one fetch. */
  manifestRequest?: Promise<QueueManifest>;
  /** The session order built from the manifest, kept on the element so it
   *  survives a ClientRouter navigation along with the audio itself. */
  queue?: readonly QueueItem[];
  /** Bumped by every tap on a track. A rebuild that resolves after a newer tap
   *  has moved the session on looks stale and is dropped instead of applying:
   *  applying it would rebuild the order around a track the reader has left and
   *  mark the wrong track "suggested". */
  request: number;
  /** Serialises queue work, so two quick Next taps cannot both act on the same
   *  snapshot of the session. */
  chain?: Promise<void>;
  /** Bumped by a reader's Play/Pause or card tap. A step captures this when it
   *  is requested and drops itself if it moved while the manifest was in flight;
   *  taps run outside the chain, so otherwise a stale step could overwrite them. */
  tap: number;
}

interface PlayerHost extends HTMLAudioElement {
  __pm?: PlayerSlot;
}

function host(): PlayerHost | null {
  return document.querySelector<PlayerHost>('[data-player-audio]');
}

/** The per-element slot, created on first use. Anything stored here survives a
 *  ClientRouter navigation when `transition:persist` does (ADR-009). */
function slotOf(audio: PlayerHost): PlayerSlot {
  audio.__pm ??= { state: { ...initialPlayerState }, wired: false, request: 0, tap: 0 };
  return audio.__pm;
}

function state(): PlayerState {
  const audio = host();
  if (!audio) return { ...initialPlayerState };
  return slotOf(audio).state;
}

function dispatch(event: PlayerEvent): void {
  const audio = host();
  if (!audio) return;
  const slot = slotOf(audio);
  slot.state = reduce(slot.state, event);
  render();
}

function q<T extends Element>(selector: string): T | null {
  return document.querySelector<T>(selector);
}

function datasetOf(element: HTMLElement): TrackSelection & { audio: string } {
  const data = element.dataset;
  return {
    slug: data.slug ?? '',
    title: data.title ?? '',
    mood: data.mood ?? '',
    cover: data.cover ?? '',
    durationSec: Number(data.duration ?? 0),
    audio: data.audio ?? '',
  };
}

/** Every playable on the page, in DOM order (state rendering updates all). */
function playables(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-play]'));
}

/** One element per track for the queue fallback, preserving page-card order.
 *  The home hero duplicates the featured track's card: prefer the normal card
 *  whenever it exists, and keep the hero only when no card carries that slug. */
function pagePlayables(): HTMLElement[] {
  const all = playables();
  const cardSlugs = new Set<string>();
  for (const element of all) {
    if (element.closest('[data-hero-play]')) continue;
    const slug = element.dataset.slug ?? '';
    if (slug) cardSlugs.add(slug);
  }
  const seen = new Set<string>();
  const unique: HTMLElement[] = [];
  for (const element of all) {
    const slug = element.dataset.slug ?? '';
    const fromHero = Boolean(element.closest('[data-hero-play]'));
    if (slug && fromHero && cardSlugs.has(slug)) continue;
    if (slug && seen.has(slug)) continue;
    if (slug) seen.add(slug);
    unique.push(element);
  }
  return unique;
}

function remember(selection: TrackSelection & { audio: string }): void {
  const audio = host();
  if (!audio) return;
  audio.dataset.slug = selection.slug;
  audio.dataset.title = selection.title;
  audio.dataset.mood = selection.mood;
  audio.dataset.cover = selection.cover;
  audio.dataset.duration = String(selection.durationSec);
  audio.dataset.audio = selection.audio;
}

function updateMediaSession(current: PlayerState): void {
  if (!('mediaSession' in navigator)) return;
  try {
    if (typeof MediaMetadata !== 'undefined') {
      // Covers are shipped WebP with a generated SVG fallback; declare the type
      // from the URL so browsers that reject the artwork simply show none.
      const artworkType = current.cover.split('?')[0]?.endsWith('.webp') ? 'image/webp' : 'image/svg+xml';
      navigator.mediaSession.metadata = new MediaMetadata({
        title: current.title,
        artist: 'PiezoSphere Music',
        album: moodLabel(current.mood),
        artwork: current.cover ? [{ src: current.cover, sizes: '400x400', type: artworkType }] : [],
      });
    }
  } catch {
    /* metadata is a nicety: lock-screen text must never break playback */
  }
}

function load(selection: TrackSelection & { audio: string }): void {
  const audio = host();
  if (!audio) return;
  remember(selection);
  dispatch({ type: 'select', track: selection });
  audio.src = selection.audio;
  audio.preload = 'none';
  updateMediaSession(state());
}

function play(): void {
  const audio = host();
  if (!audio || !audio.src) return;
  const current = state();
  if (current.status === 'error') {
    // A media error sticks to the element, so play() alone keeps rejecting and
    // tapping Play on a broken track did nothing at all. `load()` re-runs
    // resource selection for the same src, and the `select` puts the state back
    // to loading (which is also what asks for the spinner and retracts the
    // error text). This is the tap-to-retry path from the error message.
    audio.load();
    dispatch({
      type: 'select',
      track: {
        slug: current.slug,
        title: current.title,
        mood: current.mood,
        cover: current.cover,
        durationSec: current.durationSec,
      },
    });
  }
  const started = audio.play();
  if (started) {
    started.catch(() => {
      // A blocked autoplay is a pause, not a broken file: keep the card tappable.
      dispatch({ type: 'pause' });
    });
  }
}

function selectOrToggle(selection: TrackSelection & { audio: string }): void {
  const audio = host();
  if (!audio) return;
  const current = state();
  if (current.slug === selection.slug && audio.src) {
    if (audio.paused) play();
    else audio.pause();
    return;
  }
  load(selection);
  play();
}

/**
 * The queue next/prev walk.
 *
 * It used to be "the playables on this page, in DOM order", which on a mood page
 * meant its five tracks looped forever: the last chill song ended and the first
 * chill song started again. The order now comes from /queue.json (the whole
 * playable catalog) through buildSessionQueue, so a mood block ends by moving to
 * the next mood and every fourth track offers one from another mood. The page's
 * own cards are still the fallback: if the manifest has not arrived yet, or the
 * fetch failed, next/prev behaves exactly as before rather than doing nothing.
 */
function stepWithPagePlayables(direction: 1 | -1, current: PlayerState): void {
  const items = pagePlayables();
  if (!items.length) return;
  const index = items.findIndex((item) => item.dataset.slug === current.slug);
  const nextIndex = index === -1 ? (direction === 1 ? 0 : items.length - 1) : (index + direction + items.length) % items.length;
  const nextItem = items[nextIndex];
  // One playable on the page is the same "nowhere to go" case as a one-track
  // queue: passing it to select-or-toggle paused the song Next was pressed on.
  if (!nextItem || nextItem.dataset.slug === current.slug) return;
  followPlayback = true;
  selectOrToggle(datasetOf(nextItem));
}

/**
 * The manifest, fetched once per page visit on the first tap (never on load, so
 * nothing is paid for before the reader asks to play).
 *
 * The request is memoised on the element: two Next taps and an `ended` used to
 * start three fetches of the same file, and each of them then built an order of
 * its own. A failure is remembered as the empty manifest, which is the documented
 * fallback (ADR-022): Next/Prev then walk the page's own cards.
 */
function loadManifest(audio: PlayerHost): Promise<QueueManifest> {
  const slot = slotOf(audio);
  if (slot.manifest) return Promise.resolve(slot.manifest);
  slot.manifestRequest ??= (async () => {
    let manifest: QueueManifest;
    try {
      const response = await fetch('/queue.json');
      if (!response.ok) throw new Error(`queue.json ${response.status}`);
      manifest = readManifest(await response.json());
    } catch {
      manifest = readManifest(null);
    }
    slot.manifest = manifest;
    return manifest;
  })();
  return slot.manifestRequest;
}

/**
 * The session order, rooted at the track the reader last chose.
 *
 * `rebuild` is a tap on a card: it bumps the request counter, and a response that
 * arrives after a newer tap is dropped rather than applied. Because the order is
 * always rebuilt from the *current* state (the slot) and never from this call's
 * snapshot, the last tap wins instead of whichever fetch happened to land last.
 */
async function ensureQueue(rootSlug: string, rebuild: boolean): Promise<readonly QueueItem[]> {
  const audio = host();
  if (!audio) return [];
  const slot = slotOf(audio);
  if (rebuild) slot.request += 1;
  const request = slot.request;
  const manifest = await loadManifest(audio);
  // A newer tap owns the session now: this rebuild is about a track the reader
  // has already left. Answer with whatever the session holds.
  if (request !== slot.request) return slot.queue ?? [];
  slot.queue = sessionQueue(manifest, slot.queue, rootSlug, rebuild);
  return slot.queue;
}

/**
 * Runs queue work one piece at a time.
 *
 * `step` used to snapshot the current track before awaiting the manifest, so two
 * quick Next taps both resolved the same successor: the second one re-selected a
 * track that was already loading, saw `audio.paused` and paused it. Serialising
 * the work means the second press reads the state the first one produced.
 */
function serialise(work: () => Promise<void>): Promise<void> {
  const audio = host();
  if (!audio) return Promise.resolve();
  const slot = slotOf(audio);
  const run = (slot.chain ?? Promise.resolve()).then(work, work);
  // A failed link must not break the chain for the next press, and callers
  // `void` the returned promise, so the rejection is caught here instead of
  // surfacing as an unhandled rejection.
  const settled = run.catch((): void => {});
  slot.chain = settled;
  return settled;
}

/** A reader tap outside the chain: invalidates any step that snapshotted first. */
function noteTap(): void {
  const audio = host();
  if (audio) slotOf(audio).tap += 1;
}

/** A tap on a card starts a new session: rebuild the order around that track. */
function rebuildQueue(slug: string): Promise<void> {
  return serialise(async () => {
    await ensureQueue(slug, true);
    // The "suggested" note and the mini-player chrome come from the order, so
    // they are stamped after the rebuild rather than from the stale one.
    render();
  });
}

function step(direction: 1 | -1): Promise<void> {
  const audio = host();
  const tapAtRequest = audio ? slotOf(audio).tap : 0;
  return serialise(async () => {
    const current = state();
    // Read *after* the chain hands over: two presses must advance twice.
    const queue = await ensureQueue(current.slug, false);
    const live = host();
    if (!live) return;
    const now = state();
    // A Play/Pause or card tap runs outside the chain. If one landed while the
    // manifest was in flight (or before this queued step began), the reader has
    // already chosen what should play; the snapshot this step was computed for
    // is stale, so applying it would override or pause their tap.
    if (slotOf(live).tap !== tapAtRequest || now.slug !== current.slug) return;
    const next = nextInSession(queue, current.slug, direction);
    if (!next) {
      // No manifest (offline, a 404, a proxy answering HTML): the page's own
      // cards still work. A one-track queue is not "no queue": there the order
      // simply has nowhere to go and the press is a no-op, not a pause.
      if (queue.length === 0) stepWithPagePlayables(direction, now);
      return;
    }
    // The track actually changes here, so the page may follow it again (a
    // Play/Pause tap on another track's page must not set this).
    followPlayback = true;
    selectOrToggle({
      slug: next.slug,
      title: next.title,
      mood: next.mood,
      cover: next.cover,
      durationSec: next.durationSec,
      audio: next.audio,
    });
  });
}

function restoreFullscreenFocus(): void {
  const trigger = fullscreenTrigger;
  fullscreenTrigger = null;
  if (trigger?.isConnected) {
    trigger.focus();
    return;
  }
  q<HTMLElement>('.transport [data-player-fullscreen]')?.focus();
}

function toggleFullscreen(): void {
  // The whole now-playing block, not just the art: fullscreen without the
  // transport would be a room with no door.
  const stage = q<HTMLElement>('[data-now-playing]') ?? q<HTMLElement>('[data-stage]');
  const finish = (on: boolean): void => {
    if (on && !state().fullscreen) {
      const active = document.activeElement as HTMLElement | null;
      if (active && active !== document.body && !active.classList.contains('stage-close')) {
        fullscreenTrigger = active;
      }
    }
    dispatch({ type: 'fullscreen', on });
    syncFullscreenButton();
    if (on) q<HTMLElement>('.stage-close')?.focus();
    else restoreFullscreenFocus();
  };
  // Exit is derived from the state, never from the class: the class is only the
  // CSS fallback, and Astro strips it off <html> on a soft navigation. Testing it
  // meant the first Close tap re-entered fullscreen on an iPhone and the reader
  // had to tap twice.
  if (state().fullscreen) {
    if (document.fullscreenElement) {
      void document.exitFullscreen().then(() => finish(false)).catch(() => finish(false));
      return;
    }
    document.documentElement.classList.remove('is-fullscreen');
    finish(false);
    return;
  }
  // Fullscreen API first; the CSS full-viewport class is the iPhone Safari path
  // (ADR-010) where element fullscreen does not exist.
  if (stage && typeof stage.requestFullscreen === 'function' && document.fullscreenEnabled) {
    stage
      .requestFullscreen()
      .then(() => finish(true))
      .catch(() => {
        document.documentElement.classList.add('is-fullscreen');
        finish(true);
      });
    return;
  }
  document.documentElement.classList.add('is-fullscreen');
  finish(true);
}

/**
 * The CSS full-viewport class (ADR-010), derived from state on every render
 * instead of remembered.
 *
 * A soft navigation re-stamps <html>'s attributes from the incoming document and
 * drops `is-fullscreen`. The state still said fullscreen, so the chrome came back
 * while the player thought it was fullscreen, and the iPhone Close button needed
 * two taps. Deriving it from the state means every render (and `astro:after-swap`)
 * puts it back while the page has a player stage (with its Close control).
 *
 * Home, mood and trust pages have no stage: stamping the class there hid the
 * header, footer and mini-player with no way out (B13 regression). Native
 * fullscreen needs no class, so it is left off there too.
 */
/**
 * In the CSS fallback, everything outside the now-playing section is behind a
 * fixed overlay. Marking every sibling along the ancestor path inert removes
 * the hidden header/footer/related rail/tabs from the accessibility tree and
 * the tab order; exiting removes the marks. (Native fullscreen already scopes
 * the top layer to the stage, so it needs no inert marks.)
 */
function syncFullscreenIsolation(active: boolean): void {
  for (const element of document.querySelectorAll<HTMLElement>('[data-fullscreen-inert]')) {
    element.inert = false;
    element.removeAttribute('inert');
    element.removeAttribute('data-fullscreen-inert');
  }
  if (!active) return;
  const stage = q<HTMLElement>('[data-now-playing]');
  if (!stage) return;
  let node: Element | null = stage;
  while (node && node !== document.body) {
    const parent: HTMLElement | null = node.parentElement;
    if (!parent) break;
    const siblings: Element[] = Array.from(parent.children);
    for (const sibling of siblings) {
      if (sibling === node || sibling.hasAttribute('data-fullscreen-inert')) continue;
      (sibling as HTMLElement).inert = true;
      sibling.setAttribute('inert', '');
      sibling.setAttribute('data-fullscreen-inert', '');
    }
    node = parent;
  }
}

function syncFullscreenChrome(current: PlayerState): void {
  const hasStage = Boolean(q('[data-now-playing][data-slug]'));
  const cssFallback = current.fullscreen && !document.fullscreenElement && hasStage;
  document.documentElement.classList.toggle('is-fullscreen', cssFallback);
  syncFullscreenIsolation(cssFallback);
}

function syncFullscreenButton(): void {
  const on = state().fullscreen;
  for (const button of document.querySelectorAll<HTMLElement>('[data-player-fullscreen]')) {
    button.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (button.classList.contains('stage-close')) {
      button.setAttribute('aria-label', t('track.closeFullscreen'));
    } else {
      button.setAttribute('aria-label', on ? t('track.exitFullscreen') : t('track.fullscreen'));
    }
  }
}

let dragging = false;
/** The control that opened fullscreen, so Close returns focus to it. */
let fullscreenTrigger: HTMLElement | null = null;

/** True while the stage on this page is allowed to follow playback.
 *
 * Landing on a track page while a different track plays does not turn the page
 * into that track's page: the URL the reader navigated to stays, and the
 * mini-player carries the sound. Any transport tap turns following back on,
 * because changing the track is then exactly what was asked for. */
let followPlayback = true;

/** The track page we are already navigating to, so a burst of `timeupdate`
 *  events during the swap cannot queue the same navigation twice. */
let navigatingTo = '';

/**
 * Binds the document-level listeners exactly once per document.
 *
 * The flag cannot live on the <audio> element: when `transition:persist` fails
 * the element is replaced, and an element-scoped guard then added a second
 * document click listener - so one tap played and the next paused it. Module
 * scope alone is not enough either, because a re-executed client script resets
 * module state; the document is the thing the listeners hang off, so the mark
 * goes there.
 */
function wireDocumentOnce(): void {
  const doc = document as Document & { __pmDocWired?: boolean };
  if (doc.__pmDocWired) return;
  doc.__pmDocWired = true;
  wireDocument();
}

/**
 * On a track page, playback and the page must agree.
 *
 * The stage (cover, title, mood chip, scrubber, "Related" rail) is rendered for
 * the page's own track. Pressing Next, Prev, or letting a track end plays a
 * different one, and without this the old sleeve stayed on screen with the
 * new song only in the mini-player - two different tracks on one page, one of
 * them a lie. Navigating keeps the URL, the canonical, the JSON-LD and the
 * related rail true, and playback survives it because the <audio> element is
 * `transition:persist` (ADR-009) - the same mechanism the e2e suite already
 * exercises in the other direction.
 *
 * `history: 'replace'` on purpose: walking the queue with Next is one listening
 * session, not twelve pages to go back through. Back still leaves the player.
 */
function syncTrackPage(current: PlayerState): void {
  const stage = q<HTMLElement>('[data-now-playing]');
  const own = stage?.dataset.slug ?? '';
  if (!own || !current.slug || own === current.slug) {
    navigatingTo = '';
    return;
  }
  // The reader navigated here on purpose while something else was playing:
  // rewriting the URL away from the page they asked for (to the track that was
  // already playing) is worse than leaving playback in the mini-player.
  if (!followPlayback) return;
  const target = clientPath(`/track/${current.slug}/`);
  if (navigatingTo === target) return;
  navigatingTo = target;
  void navigate(target, { history: 'replace' }).catch(() => {
    // A failed transition must not wedge the guard: the next render tries again.
    navigatingTo = '';
  });
}

/** Same output as formatDuration in shared/tracks.ts, on purpose: importing that
 *  module would pull the whole content validator into the client bundle. */
function formatClock(seconds: number): string {
  const total = Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : 0;
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

function render(): void {
  const current = state();
  const playing = isPlaying(current);
  document.documentElement.dataset.playing = playing ? 'true' : 'false';
  document.documentElement.dataset.fullscreen = current.fullscreen ? 'true' : 'false';
  syncFullscreenChrome(current);

  for (const element of playables()) {
    const isCurrent = current.slug !== '' && element.dataset.slug === current.slug;
    element.setAttribute('aria-pressed', isCurrent && playing ? 'true' : 'false');
  }

  // The track this page is *about* (a mood, home or trust page has none).
  const ownTrack = q<HTMLElement>('[data-now-playing]')?.dataset.slug ?? '';
  // False only in the one case the stage cannot speak for playback: the reader
  // navigated to this track page while a different track plays (see
  // syncTrackPage). Then the page's own markup is the truth for the scrubber and
  // the mini-player carries the position.
  const stageIsPlaying = ownTrack === '' || ownTrack === current.slug;

  // The mini-player is a shortcut back to the player, not a second copy of it:
  // on the track page that already shows this track it only covers the
  // transport it duplicates (it sits 45px into the Play button at 360x640).
  const mini = q<HTMLElement>('[data-mini]');
  if (mini) {
    const onOwnTrackPage = ownTrack !== '' && ownTrack === current.slug;
    mini.hidden = !current.miniVisible || onOwnTrackPage;
    mini.setAttribute('aria-label', t('track.nowPlaying'));
  }

  const miniTitle = q<HTMLElement>('[data-mini-title]');
  if (miniTitle) {
    miniTitle.textContent = current.slug ? current.title : t('track.nothingPlaying');
    if (current.slug && localeCode() !== 'en') miniTitle.lang = 'en';
    else miniTitle.removeAttribute('lang');
  }
  const miniMood = q<HTMLElement>('[data-mini-mood]');
  if (miniMood) miniMood.textContent = current.mood ? moodLabel(current.mood) : '';
  // Why is a track from another mood playing? Because the session queue offered
  // it every fourth track (queue-core.ts). The mood label alone looks like a
  // mistake; the note says it was deliberate.
  const miniNote = q<HTMLElement>('[data-mini-note]');
  if (miniNote) {
    const item = host()?.__pm?.queue?.find((entry) => entry.slug === current.slug);
    miniNote.textContent = item?.suggestion ? t('track.suggested') : '';
  }
  const miniArt = q<HTMLImageElement>('[data-mini-art]');
  if (miniArt && current.cover && miniArt.getAttribute('src') !== current.cover) miniArt.src = current.cover;
  const miniLink = q<HTMLAnchorElement>('[data-mini-link]');
  if (miniLink && current.slug) miniLink.href = clientPath(`/track/${current.slug}/`);
  const miniProgress = q<HTMLProgressElement>('[data-mini-progress]');
  if (miniProgress) {
    miniProgress.value = progressPercent(current);
    miniProgress.setAttribute('aria-label', t('track.progress'));
  }

  for (const button of document.querySelectorAll<HTMLElement>('[data-player-toggle]')) {
    button.setAttribute('aria-label', playing ? t('common.pause') : t('common.play'));
    // The icon swap is keyed on aria-pressed, so the attribute is not decoration:
    // leaving it false showed a Play triangle on a playing track and told a
    // screen reader the toggle was unpressed while its name said "Pause".
    button.setAttribute('aria-pressed', playing ? 'true' : 'false');
  }

  // Before anything is selected the page's own markup is the truth: a track page
  // renders its real duration, and overwriting it with 0:00 would be worse than
  // leaving the scrubber disabled.
  if (current.slug && stageIsPlaying) {
    const scrub = q<HTMLInputElement>('[data-scrub]');
    if (scrub && !dragging) {
      scrub.max = String(Math.max(1, Math.round(current.durationSec)));
      scrub.value = String(Math.round(current.positionSec));
      scrub.disabled = current.status === 'error';
    }
    const currentLabel = q<HTMLElement>('[data-scrub-current]');
    if (currentLabel) currentLabel.textContent = formatClock(current.positionSec);
    const totalLabel = q<HTMLElement>('[data-scrub-total]');
    if (totalLabel) totalLabel.textContent = formatClock(current.durationSec);
  }

  // The track page has a stage that can carry the message; every other page falls
  // back to the layout-level alert, so a failed load is never silent (it was, on
  // the home grid: the button appeared to do nothing at all).
  const message = current.status === 'error' ? t('track.error') : '';
  const status = q<HTMLElement>('[data-player-status]');
  if (status) status.textContent = message;
  const alert = q<HTMLElement>('[data-player-alert]');
  if (alert) alert.textContent = status ? '' : message;

  for (const button of document.querySelectorAll<HTMLElement>('[data-player-prev]')) {
    button.setAttribute('aria-label', t('track.previous'));
  }
  for (const button of document.querySelectorAll<HTMLElement>('[data-player-next]')) {
    button.setAttribute('aria-label', t('track.next'));
  }
  // The disc and the bars answer the Play tap (DESIGN §7): data-playing on <html>
  // drives both, so no element needs a class of its own.
  syncFullscreenButton();
  syncTrackPage(current);
}

function restore(): void {
  const audio = host();
  if (!audio) return;
  const slug = audio.dataset.slug ?? '';
  const own = q<HTMLElement>('[data-now-playing]')?.dataset.slug ?? '';
  // Whether this page may follow playback: it may, unless the reader arrived
  // while a different track was playing (see syncTrackPage).
  followPlayback = slug === '' || own === '' || slug === own;
  if (!slug || !audio.getAttribute('src')) {
    render();
    return;
  }
  const selection: TrackSelection = {
    slug,
    title: audio.dataset.title ?? '',
    mood: audio.dataset.mood ?? '',
    cover: audio.dataset.cover ?? '',
    durationSec: Number(audio.dataset.duration ?? 0),
  };
  dispatch({ type: 'select', track: selection });
  dispatch({ type: 'time', positionSec: audio.currentTime, durationSec: selection.durationSec });
  if (audio.error) {
    // A soft navigation re-runs this module with a fresh state while the element
    // still holds the failure. Forgetting it turned the error message - and with
    // it the tap-to-retry - back into a player that looked merely paused.
    dispatch({ type: 'error' });
  } else {
    dispatch({ type: audio.paused ? 'pause' : 'playing' });
  }
  updateMediaSession(state());
}

/** Element-level wiring: once per <audio> element, because the element outlives
 *  the page body and re-binding would double-count every media event. */
function wireElement(audio: PlayerHost): void {
  audio.addEventListener('play', () => dispatch({ type: 'playing' }));
  // `waiting` puts the state back to loading while the buffer refills, so
  // something has to leave loading again or the disc never spins and the
  // Play/Pause label never flips. `playing` is that event: it fires on the
  // first audible frame and again after every stall or seek.
  audio.addEventListener('playing', () => dispatch({ type: 'playing' }));
  // Some browsers resume a seeked track without a fresh `playing` event when
  // the data was already buffered; canplay covers that, but only while the
  // element is actually unpaused (canplay also fires for a paused load).
  audio.addEventListener('canplay', () => {
    if (!audio.paused) dispatch({ type: 'playing' });
  });
  audio.addEventListener('pause', () => {
    if (!audio.ended) dispatch({ type: 'pause' });
  });
  audio.addEventListener('waiting', () => dispatch({ type: 'loading' }));
  audio.addEventListener('ended', () => {
    dispatch({ type: 'ended' });
    // advancing is async (the manifest may still be loading); nothing awaits it
    // and a rejection would be an unhandled promise, so it is voided explicitly.
    void step(1);
  });
  audio.addEventListener('error', () => dispatch({ type: 'error' }));
  audio.addEventListener('timeupdate', () => {
    dispatch({ type: 'time', positionSec: audio.currentTime, durationSec: audio.duration });
  });
  audio.addEventListener('loadedmetadata', () => {
    dispatch({ type: 'time', positionSec: audio.currentTime, durationSec: audio.duration });
  });

  if ('mediaSession' in navigator) {
    try {
      navigator.mediaSession.setActionHandler('play', () => play());
      navigator.mediaSession.setActionHandler('pause', () => host()?.pause());
      navigator.mediaSession.setActionHandler('nexttrack', () => void step(1));
      navigator.mediaSession.setActionHandler('previoustrack', () => void step(-1));
    } catch {
      /* not every browser exposes every action; lock-screen control is optional */
    }
  }
}

/** Document-level wiring: once per page load, and independent of the <audio>
 *  element (B12). Delegation survives the body swap that ClientRouter does. */
function wireDocument(): void {
  document.addEventListener('fullscreenchange', () => {
    const wasFullscreen = state().fullscreen;
    const on = Boolean(document.fullscreenElement);
    dispatch({ type: 'fullscreen', on });
    syncFullscreenButton();
    if (wasFullscreen && !on) restoreFullscreenFocus();
  });

  // Re-stamp the CSS fullscreen class the swap just stripped, before the first
  // frame of the new page is painted (B13).
  //
  // Re-derive followPlayback from the swapped-in DOM here, not only in wire()
  // on astro:page-load: between the swap and page-load a media event (a
  // timeupdate) can render with the outgoing page's flag still true, and
  // syncTrackPage would navigate the reader straight back to the playing track.
  // That window is tiny on a fast machine and reliably lost under load.
  document.addEventListener('astro:after-swap', () => {
    const stageSlug = q<HTMLElement>('[data-now-playing]')?.dataset.slug ?? '';
    const current = state().slug;
    followPlayback = stageSlug === '' || current === '' || stageSlug === current;
    syncFullscreenChrome(state());
  });

  // A scrub drag that ends outside the input never sees its own pointerup, and
  // `dragging` then stayed true for the rest of the visit, freezing the scrubber
  // position that render() refuses to update while a drag is in progress.
  const release = (): void => {
    dragging = false;
  };
  document.addEventListener('pointerup', release);
  document.addEventListener('pointercancel', release);

  document.addEventListener('click', (event) => {
    const target = event.target as Element | null;
    if (!target) return;

    const playTarget = target.closest<HTMLElement>('[data-play]');
    if (playTarget) {
      event.preventDefault();
      followPlayback = true;
      noteTap();
      const selection = datasetOf(playTarget);
      // A tap chooses the mood for the session that follows: rebuilding the
      // queue here is what makes "next" after tapping a focus track play the
      // rest of focus rather than whatever was playing before. The rebuild goes
      // through the same chain as Next/Prev, so the new order is in place before
      // the next press acts on it.
      selectOrToggle(selection);
      void rebuildQueue(selection.slug);
      return;
    }
    if (target.closest('[data-player-toggle]')) {
      // A Play/Pause tap does not change the track: on another track's page it
      // must not start following playback and rewrite the URL away from the
      // page the reader is on.
      noteTap();
      const current = state();
      if (!current.slug) return;
      const media = host();
      if (!media) return;
      if (media.paused) play();
      else media.pause();
      return;
    }
    if (target.closest('[data-player-next]')) {
      void step(1);
      return;
    }
    if (target.closest('[data-player-prev]')) {
      void step(-1);
      return;
    }
    if (target.closest('[data-player-fullscreen]')) {
      toggleFullscreen();
    }
  });
}

function wire(): void {
  const audio = host();
  if (!audio) return;
  const slot = slotOf(audio);
  navigatingTo = '';
  if (!slot.wired) {
    slot.wired = true;
    wireElement(audio);
  }
  wireDocumentOnce();
  bindPage();
  restore();
}

/** Per-page controls: the scrubber only exists on a track page, and its node is
 *  replaced on every navigation, so it is bound per page-load. */
function bindPage(): void {
  const scrub = q<HTMLInputElement>('[data-scrub]');
  if (!scrub || scrub.dataset.bound === 'true') return;
  scrub.dataset.bound = 'true';
  scrub.addEventListener('pointerdown', () => {
    dragging = true;
  });
  const release = (): void => {
    dragging = false;
  };
  scrub.addEventListener('pointerup', release);
  scrub.addEventListener('pointercancel', release);
  scrub.addEventListener('input', () => {
    const media = host();
    if (!media || !Number.isFinite(media.duration) || media.duration <= 0) return;
    const seconds = (Number(scrub.value) / Number(scrub.max)) * media.duration;
    media.currentTime = seconds;
    dispatch({ type: 'scrub', positionSec: seconds });
  });
}

// ClientRouter fires astro:page-load on the first load and after every
// navigation, so this is the one init path that always runs.
document.addEventListener('astro:page-load', wire);
if (document.readyState !== 'loading') wire();
