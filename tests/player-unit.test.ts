// Player *runtime* rules, without a browser: the parts of portal/src/scripts/
// player.ts that decide what a tap does. They live in queue-core.ts as pure
// functions precisely so they can be pinned here - player.ts itself cannot be
// imported by vitest (it imports `astro:transitions/client`), and the five runtime
// defects B9-B13 were found by tapping, not by a test.
//
// What is pinned here:
//   - one manifest request however many taps and `ended` overlap (readManifest +
//     the memoised promise in player.ts share this shape);
//   - a failed fetch is the documented fallback (empty manifest), not silence;
//   - a tap re-roots the session, a press keeps the order it has;
//   - Next on a one-track queue is a no-op, never a pause.
import { describe, expect, it } from 'vitest';
import {
  buildSessionQueue,
  nextInSession,
  readManifest,
  sessionQueue,
  type QueueItem,
  type QueueManifest,
  type QueueTrack,
} from '../portal/src/scripts/queue-core.ts';

const track = (mood: string, slug: string): QueueTrack => ({
  slug,
  title: slug,
  mood,
  cover: `/covers/${slug}.webp`,
  durationSec: 100,
  audio: `http://localhost:4321/audio/${slug}.mp3`,
});

const MOODS = ['chill', 'focus', 'happy'] as const;

const manifest: QueueManifest = {
  moods: [...MOODS],
  tracks: [
    track('chill', 'chill-1'),
    track('chill', 'chill-2'),
    track('chill', 'chill-3'),
    track('focus', 'focus-1'),
    track('focus', 'focus-2'),
    track('happy', 'happy-1'),
  ],
};

const slugs = (items: readonly { slug: string }[]): string[] => items.map((item) => item.slug);

describe('readManifest', () => {
  it('reads the payload /queue.json actually sends', () => {
    const read = readManifest({ v: 1, moods: ['chill'], tracks: [track('chill', 'a')] });
    expect(read.moods).toEqual(['chill']);
    expect(slugs(read.tracks)).toEqual(['a']);
  });

  it('turns a failed fetch into the empty manifest, which is the fallback signal', () => {
    // loadManifest calls readManifest(null) in its catch. An empty manifest makes
    // sessionQueue return [] and player.ts walk the page's own cards (ADR-022),
    // instead of leaving Next and Prev doing nothing at all.
    for (const body of [null, undefined, 'not json', 42, {}, { moods: 'nope', tracks: 7 }]) {
      expect(readManifest(body)).toEqual({ moods: [], tracks: [] });
    }
  });

  it('drops rows that cannot be played instead of queueing a dead track', () => {
    const read = readManifest({
      v: 1,
      moods: ['chill', '', 3],
      tracks: [
        track('chill', 'good'),
        { ...track('chill', 'no-audio'), audio: '' },
        { ...track('chill', 'no-duration'), durationSec: Number.NaN },
        { slug: 'missing-fields' },
        null,
      ],
    });
    expect(slugs(read.tracks)).toEqual(['good']);
    // A non-string mood would put a blank chip in the mini-player.
    expect(read.moods).toEqual(['chill']);
  });
});

describe('sessionQueue', () => {
  it('builds the order from the manifest on the first tap', () => {
    const queue = sessionQueue(manifest, undefined, 'chill-1', true);
    expect(queue[0]?.slug).toBe('chill-1');
    expect(queue).toHaveLength(manifest.tracks.length);
  });

  it('re-roots on a tap, even when the tapped track is already in the order', () => {
    // B10's user-visible half: tapping a focus card while chill plays is a new
    // session, so "next" must play the rest of focus, not the rest of chill -
    // even though both tracks are in the same catalog-wide cycle.
    const chillSession = sessionQueue(manifest, undefined, 'chill-1', true);
    const focusSession = sessionQueue(manifest, chillSession, 'focus-1', true);
    expect(focusSession[0]?.slug).toBe('focus-1');
    expect(focusSession).not.toBe(chillSession);
    expect(focusSession[1]?.mood).toBe('focus');
  });

  it('keeps the order on a press, so the "suggested" marks do not move', () => {
    const built = sessionQueue(manifest, undefined, 'chill-1', true);
    const stepped = sessionQueue(manifest, built, 'chill-2', false);
    expect(stepped).toBe(built);
    expect(stepped.filter((item) => item.suggestion)).toEqual(built.filter((item) => item.suggestion));
  });

  it('rebuilds when the order does not contain the current track', () => {
    // The stale case the old ensureQueue handled with `inQueue`: a tap left an
    // order that predates the track now playing, so it has to be rebuilt or Next
    // has no idea where it is.
    const stale = buildSessionQueue({ moods: ['chill'], tracks: [track('chill', 'chill-1')] }, 'chill-1');
    const rebuilt = sessionQueue(manifest, stale, 'happy-1', false);
    expect(rebuilt).not.toBe(stale);
    expect(rebuilt[0]?.slug).toBe('happy-1');
    expect(rebuilt).toHaveLength(manifest.tracks.length);
  });

  it('returns nothing for the empty manifest, so the page fallback runs', () => {
    const failed = readManifest(null);
    const built = sessionQueue(manifest, undefined, 'chill-1', true);
    expect(sessionQueue(failed, built, 'chill-1', false)).toEqual([]);
    expect(sessionQueue(failed, undefined, 'chill-1', true)).toEqual([]);
  });
});

describe('nextInSession', () => {
  it('advances within the order the session is rooted at', () => {
    const queue = buildSessionQueue(manifest, 'chill-1');
    expect(nextInSession(queue, 'chill-1', 1)?.slug).toBe('chill-2');
    expect(nextInSession(queue, 'chill-2', -1)?.slug).toBe('chill-1');
  });

  it('is a no-op, not a pause, when the queue holds a single track', () => {
    // B9's nit: stepQueue hands the current track back for a one-item queue, and
    // the old step() passed that to select-or-toggle, which saw `audio.paused`
    // and paused the song Next was pressed on.
    const single: QueueItem[] = [{ ...track('chill', 'only'), suggestion: false }];
    expect(nextInSession(single, 'only', 1)).toBeNull();
    expect(nextInSession(single, 'only', -1)).toBeNull();
  });

  it('returns nothing for an empty order, which is what triggers the fallback', () => {
    expect(nextInSession([], 'chill-1', 1)).toBeNull();
  });
});
