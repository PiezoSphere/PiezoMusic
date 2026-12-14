import { describe, expect, it } from 'vitest';
import { SUGGESTION_EVERY, buildSessionQueue, stepQueue, type QueueManifest } from '../portal/src/scripts/queue-core.ts';

const MOODS = ['chill', 'focus', 'happy', 'romantic', 'sad', 'workout', 'festive', 'sleep'] as const;

const track = (mood: string, slug: string) => ({
  slug,
  title: slug,
  mood,
  cover: `/covers/${slug}.webp`,
  durationSec: 100,
  audio: `http://localhost:4321/audio/${slug}.mp3`,
});

/** A catalog shaped like the real one: five chill, two focus, one happy. */
const manifest: QueueManifest = {
  moods: [...MOODS],
  tracks: [
    track('chill', 'chill-1'),
    track('chill', 'chill-2'),
    track('chill', 'chill-3'),
    track('chill', 'chill-4'),
    track('chill', 'chill-5'),
    track('focus', 'focus-1'),
    track('focus', 'focus-2'),
    track('happy', 'happy-1'),
  ],
};

const slugs = (items: readonly { slug: string }[]) => items.map((item) => item.slug);

describe('buildSessionQueue', () => {
  it('plays a category to its end and then leaves it, instead of looping it', () => {
    const queue = buildSessionQueue(manifest, 'chill-1');
    // The old queue was the mood page's own five cards: after chill-5 it went
    // straight back to chill-1 and never left. Now chill-5 is followed by a
    // different mood.
    const afterChill = queue.slice(slugs(queue).indexOf('chill-5') + 1);
    expect(afterChill.length).toBeGreaterThan(0);
    expect(afterChill[0]?.mood).not.toBe('chill');
    // ...and the mood block itself is intact and in order, with the interlude
    // dropped in between the fourth and fifth chill tracks.
    const chillOrder = slugs(queue.filter((item) => item.mood === 'chill' && !item.suggestion));
    expect(chillOrder).toEqual(['chill-1', 'chill-2', 'chill-3', 'chill-4', 'chill-5']);
  });

  it('resumes from the tapped track, not from the top of the category', () => {
    const queue = buildSessionQueue(manifest, 'chill-4');
    expect(queue[0]?.slug).toBe('chill-4');
    // The rest of the mood plays first, nothing repeats, and the tracks before
    // the tap come back only when the cycle wraps round.
    expect(slugs(queue).slice(0, 2)).toEqual(['chill-4', 'chill-5']);
    expect(queue[2]?.mood).toBe('focus');
    expect(new Set(slugs(queue)).size).toBe(slugs(queue).length);
    expect(slugs(queue).indexOf('chill-1')).toBeGreaterThan(slugs(queue).indexOf('happy-1'));
  });

  it('counts the suggestion cadence across the session, not per mood', () => {
    // From chill-4 there are only two chill tracks left, and the focus block has
    // two: four tracks in total, so the suggestion still arrives on time.
    const queue = buildSessionQueue(manifest, 'chill-4');
    expect(slugs(queue).slice(0, 5)).toEqual(['chill-4', 'chill-5', 'focus-1', 'focus-2', 'happy-1']);
    expect(queue[4]?.suggestion).toBe(true);
  });

  it('offers one track from another mood every fourth track played', () => {
    const queue = buildSessionQueue(manifest, 'chill-1');
    const suggestions = queue.filter((item) => item.suggestion);
    expect(suggestions.length).toBeGreaterThan(0);
    // The first interlude lands right after the fourth chill track.
    expect(slugs(queue).slice(0, 6)).toEqual(['chill-1', 'chill-2', 'chill-3', 'chill-4', 'focus-1', 'chill-5']);
    expect(queue[4]?.suggestion).toBe(true);
    expect(queue[4]?.mood).toBe('focus');
    // It is never the mood being played: "suggested" has to mean something else.
    for (const item of suggestions) expect(item.mood).not.toBe('chill');
    expect(SUGGESTION_EVERY).toBe(4);
  });

  it('takes each suggestion from the next mood in rotation that still has something', () => {
    // Two suggestions' worth of tracks, with focus exhausted by the first
    // interlude: the second must come from happy rather than repeating focus.
    const wider: QueueManifest = {
      moods: [...MOODS],
      tracks: [
        ...Array.from({ length: 5 }, (_, index) => track('chill', `chill-${index + 1}`)),
        track('focus', 'focus-1'),
        track('happy', 'happy-1'),
        track('happy', 'happy-2'),
        track('happy', 'happy-3'),
        track('sad', 'sad-1'),
        track('sad', 'sad-2'),
        track('romantic', 'romantic-1'),
        track('romantic', 'romantic-2'),
      ],
    };
    const queue = buildSessionQueue(wider, 'chill-1');
    const suggestions = queue.filter((item) => item.suggestion);
    // focus is spent by the first interlude, and the canonical order puts
    // romantic right after happy - the scan keeps moving forward rather than
    // repeating a spent mood or inventing an order of its own.
    expect(suggestions.map((item) => item.mood)).toEqual(['focus', 'romantic']);
    expect(slugs(queue).slice(0, 8)).toEqual([
      'chill-1', 'chill-2', 'chill-3', 'chill-4', 'focus-1', 'chill-5', 'happy-1', 'happy-2',
    ]);
    expect(suggestions[0]?.slug).toBe('focus-1');
  });

  it('queues every playable track exactly once per cycle', () => {
    const queue = buildSessionQueue(manifest, 'chill-1');
    expect(slugs(queue).sort()).toEqual(slugs(manifest.tracks).sort());
  });

  it('rotates through the canonical mood order rather than the manifest’s track order', () => {
    // Starting in focus: focus's block first, then happy, and chill comes last
    // even though its rows are first in the file.
    const queue = buildSessionQueue(manifest, 'focus-1');
    expect(slugs(queue)[0]).toBe('focus-1');
    const order = queue.filter((item) => !item.suggestion).map((item) => item.mood);
    const blocks = order.filter((mood, index) => index === 0 || order[index - 1] !== mood);
    expect(blocks).toEqual(['focus', 'happy', 'chill']);
  });

  it('builds a sane cycle for the real catalog', async () => {
    const { readdirSync, readFileSync } = await import('node:fs');
    const { MOODS: realMoods } = await import('../shared/tracks.ts');
    const dir = 'content/tracks';
    const tracks = readdirSync(dir)
      .filter((name) => name.endsWith('.json'))
      .map((name) => JSON.parse(readFileSync(`${dir}/${name}`, 'utf8')) as { slug: string; mood: string; title: string; durationSec: number })
      .filter((entry) => (entry as { kind?: string }).kind !== 'embed')
      .map((entry) => track(entry.mood, entry.slug));
    const real: QueueManifest = { moods: [...realMoods], tracks: tracks.sort((a, b) => a.mood.localeCompare(b.mood) || a.slug.localeCompare(b.slug)) };
    const queue = buildSessionQueue(real, tracks[0]?.slug ?? '');
    // Every playable track once, no repeats, and a suggestion roughly every four.
    expect(queue).toHaveLength(real.tracks.length);
    expect(new Set(slugs(queue)).size).toBe(real.tracks.length);
    const suggestions = queue.filter((item) => item.suggestion);
    // Every fourth play asks for one; the count tapers at the tail of the cycle,
    // when the only tracks left belong to the mood already playing.
    expect(suggestions.length).toBeGreaterThanOrEqual(6);
    // A suggestion always comes from another mood than the track before it.
    queue.forEach((item, index) => {
      if (item.suggestion && index > 0) expect(item.mood).not.toBe(queue[index - 1]?.mood);
    });
  });

  it('suggests nothing when there is no other mood to suggest from', () => {
    const single: QueueManifest = {
      moods: [...MOODS],
      tracks: [track('chill', 'a'), track('chill', 'b'), track('chill', 'c'), track('chill', 'd'), track('chill', 'e')],
    };
    const queue = buildSessionQueue(single, 'a');
    expect(queue.filter((item) => item.suggestion)).toEqual([]);
    expect(slugs(queue)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('starts at the top when the slug is unknown, and survives an empty manifest', () => {
    expect(slugs(buildSessionQueue(manifest, 'gone'))[0]).toBe('chill-1');
    expect(buildSessionQueue({ moods: [], tracks: [] }, 'x')).toEqual([]);
    expect(buildSessionQueue(null, 'x')).toEqual([]);
  });

  it('honours a different suggestion interval', () => {
    const queue = buildSessionQueue(manifest, 'chill-1', { suggestionEvery: 2 });
    expect(queue[2]?.suggestion).toBe(true);
    expect(queue[2]?.slug).toBe('focus-1');
  });
});

describe('stepQueue', () => {
  const queue = buildSessionQueue(manifest, 'chill-1');

  it('walks forward and backward through the queue', () => {
    expect(stepQueue(queue, 'chill-1', 1)?.slug).toBe('chill-2');
    expect(stepQueue(queue, 'chill-2', -1)?.slug).toBe('chill-1');
  });

  it('wraps at both ends rather than stopping', () => {
    const last = queue[queue.length - 1];
    expect(stepQueue(queue, last?.slug ?? '', 1)?.slug).toBe(queue[0]?.slug);
    expect(stepQueue(queue, queue[0]?.slug ?? '', -1)?.slug).toBe(last?.slug);
  });

  it('treats a current track that is not in the queue as the start of a new cycle', () => {
    expect(stepQueue(queue, 'not-queued', 1)?.slug).toBe(queue[0]?.slug);
    expect(stepQueue(queue, 'not-queued', -1)?.slug).toBe(queue[queue.length - 1]?.slug);
    expect(stepQueue([], 'anything', 1)).toBeNull();
  });
});
