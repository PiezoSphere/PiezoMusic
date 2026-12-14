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
import { buildSessionQueue, stepQueue, type QueueItem, type QueueManifest } from './queue-core.ts';
import {
  initialPlayerState,
  isPlaying,
  progressPercent,
  reduce,
  type PlayerEvent,
  type PlayerState,
  type TrackSelection,
} from './player-state.ts';

interface PlayerHost extends HTMLAudioElement {
  __pm?: {
    state: PlayerState;
    wired: boolean;
    /** The /queue.json manifest, fetched once on the first tap. */
    manifest?: QueueManifest;
    /** The session order built from the manifest, kept on the element so it
     *  survives a ClientRouter navigation along with the audio itself. */
    queue?: QueueItem[];
  };
}

const ERROR_COPY = "This song didn't load. Check your connection, then tap Play.";

function host(): PlayerHost | null {
  return document.querySelector<PlayerHost>('[data-player-audio]');
}

function state(): PlayerState {
  const audio = host();
  if (!audio) return { ...initialPlayerState };
  audio.__pm ??= { state: { ...initialPlayerState }, wired: false };
  return audio.__pm.state;
}

function dispatch(event: PlayerEvent): void {
  const audio = host();
  if (!audio) return;
  audio.__pm ??= { state: { ...initialPlayerState }, wired: false };
  audio.__pm.state = reduce(audio.__pm.state, event);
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

/** Every playable on the page, in DOM order: the queue next/prev walks. */
function playables(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[data-play]'));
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
      navigator.mediaSession.metadata = new MediaMetadata({
        title: current.title,
        artist: 'PochiMusic',
        album: current.mood.toUpperCase(),
        // A data: URL is what we have (covers are generated, no image files).
        // Browsers that reject data artwork simply show no artwork.
        artwork: current.cover ? [{ src: current.cover, sizes: '400x400', type: 'image/svg+xml' }] : [],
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
  const items = playables();
  if (!items.length) return;
  const index = items.findIndex((item) => item.dataset.slug === current.slug);
  const nextIndex = index === -1 ? (direction === 1 ? 0 : items.length - 1) : (index + direction + items.length) % items.length;
  const nextItem = items[nextIndex];
  if (!nextItem) return;
  selectOrToggle(datasetOf(nextItem));
}

/**
 * The manifest, fetched once per page visit on the first tap (never on load, so
 * nothing is paid for before the reader asks to play). A failure is remembered:
 * a second attempt would only repeat the same wait while Next/Prev sits silent.
 */
async function ensureQueue(startSlug: string, rebuild: boolean): Promise<QueueItem[]> {
  const audio = host();
  if (!audio) return [];
  audio.__pm ??= { state: { ...initialPlayerState }, wired: false };
  const slot = audio.__pm;
  if (!slot.manifest) {
    try {
      const response = await fetch('/queue.json');
      if (!response.ok) throw new Error(`queue.json ${response.status}`);
      const data = (await response.json()) as QueueManifest & { v?: number };
      slot.manifest = { moods: data.moods ?? [], tracks: data.tracks ?? [] };
    } catch {
      slot.manifest = { moods: [], tracks: [] };
    }
  }
  const manifest = slot.manifest;
  if (!manifest || manifest.tracks.length === 0) return [];
  const inQueue = slot.queue?.some((item) => item.slug === startSlug) ?? false;
  if (rebuild || !slot.queue || !inQueue) slot.queue = buildSessionQueue(manifest, startSlug);
  return slot.queue ?? [];
}

async function step(direction: 1 | -1): Promise<void> {
  const audio = host();
  if (!audio) return;
  const current = state();
  // Resolves from the memoised manifest on every call after the first, and
  // rebuilds the order when the current track is not in it (a tap from another
  // mood whose rebuild was still in flight).
  const queue = await ensureQueue(current.slug, false);
  if (queue.length === 0) {
    // No manifest (offline, or a 404): the page's own cards still work.
    stepWithPagePlayables(direction, current);
    return;
  }
  const next = stepQueue(queue, current.slug, direction);
  if (!next) return;
  selectOrToggle({
    slug: next.slug,
    title: next.title,
    mood: next.mood,
    cover: next.cover,
    durationSec: next.durationSec,
    audio: next.audio,
  });
}

function toggleFullscreen(): void {
  const root = document.documentElement;
  // The whole now-playing block, not just the art: fullscreen without the
  // transport would be a room with no door.
  const stage = q<HTMLElement>('[data-now-playing]') ?? q<HTMLElement>('[data-stage]');
  const finish = (on: boolean): void => {
    dispatch({ type: 'fullscreen', on });
    syncFullscreenButton();
  };
  if (document.fullscreenElement) {
    void document.exitFullscreen().then(() => finish(false)).catch(() => finish(false));
    return;
  }
  if (root.classList.contains('is-fullscreen')) {
    root.classList.remove('is-fullscreen');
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
        root.classList.add('is-fullscreen');
        finish(true);
      });
    return;
  }
  root.classList.add('is-fullscreen');
  finish(true);
}

function syncFullscreenButton(): void {
  const on = state().fullscreen;
  for (const button of document.querySelectorAll<HTMLElement>('[data-player-fullscreen]')) {
    button.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (!button.classList.contains('stage-close')) {
      button.setAttribute('aria-label', on ? 'Exit fullscreen' : 'Fullscreen');
    }
  }
}

let dragging = false;

/** The track page we are already navigating to, so a burst of `timeupdate`
 *  events during the swap cannot queue the same navigation twice. */
let navigatingTo = '';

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
  const target = `/track/${current.slug}/`;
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

  for (const element of playables()) {
    const isCurrent = current.slug !== '' && element.dataset.slug === current.slug;
    element.setAttribute('aria-pressed', isCurrent && playing ? 'true' : 'false');
  }

  // The mini-player is a shortcut back to the player, not a second copy of it:
  // on the track page that already shows this track it only covers the
  // transport it duplicates (it sits 45px into the Play button at 360x640).
  const mini = q<HTMLElement>('[data-mini]');
  if (mini) {
    const ownTrack = q<HTMLElement>('[data-now-playing]')?.dataset.slug ?? '';
    const onOwnTrackPage = ownTrack !== '' && ownTrack === current.slug;
    mini.hidden = !current.miniVisible || onOwnTrackPage;
  }

  const miniTitle = q<HTMLElement>('[data-mini-title]');
  if (miniTitle) miniTitle.textContent = current.title;
  const miniMood = q<HTMLElement>('[data-mini-mood]');
  if (miniMood) miniMood.textContent = current.mood.toUpperCase();
  // Why is a track from another mood playing? Because the session queue offered
  // it every fourth track (queue-core.ts). The mood label alone looks like a
  // mistake; the note says it was deliberate.
  const miniNote = q<HTMLElement>('[data-mini-note]');
  if (miniNote) {
    const item = host()?.__pm?.queue?.find((entry) => entry.slug === current.slug);
    miniNote.textContent = item?.suggestion ? 'suggested' : '';
  }
  const miniArt = q<HTMLImageElement>('[data-mini-art]');
  if (miniArt && current.cover && miniArt.getAttribute('src') !== current.cover) miniArt.src = current.cover;
  const miniLink = q<HTMLAnchorElement>('[data-mini-link]');
  if (miniLink && current.slug) miniLink.href = `/track/${current.slug}/`;
  const miniProgress = q<HTMLProgressElement>('[data-mini-progress]');
  if (miniProgress) miniProgress.value = progressPercent(current);

  for (const button of document.querySelectorAll<HTMLElement>('[data-player-toggle]')) {
    button.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    // The icon swap is keyed on aria-pressed, so the attribute is not decoration:
    // leaving it false showed a Play triangle on a playing track and told a
    // screen reader the toggle was unpressed while its name said "Pause".
    button.setAttribute('aria-pressed', playing ? 'true' : 'false');
  }

  // Before anything is selected the page's own markup is the truth: a track page
  // renders its real duration, and overwriting it with 0:00 would be worse than
  // leaving the scrubber disabled.
  if (current.slug) {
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
  const message = current.status === 'error' ? ERROR_COPY : '';
  const status = q<HTMLElement>('[data-player-status]');
  if (status) status.textContent = message;
  const alert = q<HTMLElement>('[data-player-alert]');
  if (alert) alert.textContent = status ? '' : message;

  // The disc and the bars answer the Play tap (DESIGN §7): data-playing on <html>
  // drives both, so no element needs a class of its own.
  syncFullscreenButton();
  syncTrackPage(current);
}

function restore(): void {
  const audio = host();
  if (!audio) return;
  const slug = audio.dataset.slug ?? '';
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
  dispatch({ type: audio.paused ? 'pause' : 'playing' });
  updateMediaSession(state());
}

function wire(): void {
  const audio = host();
  if (!audio) return;
  audio.__pm ??= { state: { ...initialPlayerState }, wired: false };
  navigatingTo = '';
  if (audio.__pm.wired) {
    bindPage();
    restore();
    return;
  }
  audio.__pm.wired = true;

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

  document.addEventListener('fullscreenchange', () => {
    const on = Boolean(document.fullscreenElement);
    if (!on) document.documentElement.classList.remove('is-fullscreen');
    dispatch({ type: 'fullscreen', on });
    syncFullscreenButton();
  });

  document.addEventListener('click', (event) => {
    const target = event.target as Element | null;
    if (!target) return;

    const playTarget = target.closest<HTMLElement>('[data-play]');
    if (playTarget) {
      event.preventDefault();
      const selection = datasetOf(playTarget);
      // A tap chooses the mood for the session that follows: rebuilding the
      // queue here is what makes "next" after tapping a focus track play the
      // rest of focus rather than whatever was playing before.
      void ensureQueue(selection.slug, true);
      selectOrToggle(selection);
      return;
    }
    if (target.closest('[data-player-toggle]')) {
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
