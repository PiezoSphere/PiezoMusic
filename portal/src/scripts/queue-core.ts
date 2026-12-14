// The session queue: what plays after the current track.
//
// The page's own DOM was the queue (`[data-play]` in DOM order), which meant a
// mood page looped its own five tracks forever: the last chill song ended and the
// first chill song started again, and the reader never heard anything else. Two
// rules replace that, and both are decided here so they can be tested without a
// browser:
//
//   1. a category is a block, not a loop. When a mood's tracks run out the queue
//      moves to the next mood in the canonical order (shared/tracks.ts MOODS),
//      wrapping once around the whole catalog before it repeats a track;
//   2. every SUGGESTION_EVERY tracks played, one track from a *different* mood
//      than the one being played is offered - the "suggested" interlude. The
//      cadence is counted across the session, not per mood, so a mood that has
//      two tracks left still gets its suggestion instead of slipping past. It is
//      taken from the next mood in rotation that still has something unplayed, so
//      it previews where the queue is heading instead of jumping somewhere at
//      random.
//
// Every playable track appears exactly once per cycle, so the interlude can never
// duplicate a track that the mood block would also play.
//
// Pure: no DOM, no fetch, no state. player.ts holds the queue on the persisted
// <audio> element and asks this module to build a new one when the reader taps a
// track from another mood.

export interface QueueTrack {
  slug: string;
  title: string;
  mood: string;
  cover: string;
  durationSec: number;
  audio: string;
}

export interface QueueManifest {
  /** Canonical mood order, so the rotation is the site's order and not the JSON's. */
  moods: readonly string[];
  tracks: readonly QueueTrack[];
}

export interface QueueItem extends QueueTrack {
  /** True when this track was inserted as a cross-mood suggestion. */
  suggestion: boolean;
}

/** One suggestion per four tracks played. */
export const SUGGESTION_EVERY = 4;

export interface QueueOptions {
  suggestionEvery?: number;
}

/**
 * The order to play starting from `startSlug`: the rest of that track's mood,
 * with a suggestion from another mood after every `suggestionEvery` tracks, then
 * the next mood in the canonical order, and so on until every playable track has
 * been queued once. Returns [] when the manifest has no tracks.
 */
export function buildSessionQueue(
  manifest: QueueManifest | null | undefined,
  startSlug: string,
  options: QueueOptions = {},
): QueueItem[] {
  const tracks = manifest?.tracks ?? [];
  if (tracks.length === 0) return [];

  const every = Math.max(1, Math.floor(options.suggestionEvery ?? SUGGESTION_EVERY));
  const declared = manifest?.moods?.filter((mood) => tracks.some((track) => track.mood === mood)) ?? [];
  // A track whose mood is missing from the manifest's list still gets played; its
  // mood is appended rather than silently dropped.
  const extra = [...new Set(tracks.map((track) => track.mood))].filter((mood) => !declared.includes(mood));
  const moods = [...declared, ...extra];

  const startIndex = Math.max(
    0,
    tracks.findIndex((track) => track.slug === startSlug),
  );
  const start = tracks[startIndex] ?? tracks[0];
  if (!start) return [];
  const startMood = start.mood;

  const startAt = moods.indexOf(startMood);
  const rotation = startAt <= 0 ? [...moods] : [...moods.slice(startAt), ...moods.slice(0, startAt)];

  const queue: QueueItem[] = [];
  const used = new Set<string>();

  const push = (track: QueueTrack, suggestion: boolean): void => {
    queue.push({ ...track, suggestion });
    used.add(track.slug);
  };

  /** The next unplayed track from another mood, scanning forward in the rotation. */
  const suggest = (fromMood: string): QueueTrack | null => {
    const base = rotation.indexOf(fromMood);
    for (let offset = 1; offset <= rotation.length; offset++) {
      const mood = rotation[(base + offset) % rotation.length];
      if (mood === fromMood) continue;
      const candidate = tracks.find((track) => track.mood === mood && !used.has(track.slug));
      if (candidate) return candidate;
    }
    return null;
  };

  // Counted across the session: "every four songs" is about the listening, not
  // about the block a song happened to come from.
  let played = 0;
  for (const mood of rotation) {
    const indices = tracks.reduce<number[]>((all, track, index) => {
      if (track.mood === mood) all.push(index);
      return all;
    }, []);
    // The starting mood resumes at the tapped track; every later mood starts at
    // the top of its own block.
    const from = mood === startMood ? Math.max(0, indices.indexOf(startIndex)) : 0;
    for (const index of indices.slice(from)) {
      const track = tracks[index];
      if (!track || used.has(track.slug)) continue;
      push(track, false);
      played++;
      if (played % every === 0) {
        const interlude = suggest(mood);
        if (interlude) push(interlude, true);
      }
    }
  }

  // A track the rotation somehow skipped (a mood absent from the manifest list)
  // must not silently vanish from the queue.
  for (const track of tracks) if (!used.has(track.slug)) push(track, false);

  return queue;
}

/**
 * Which item comes after (or before) `currentSlug`, wrapping at the ends.
 *
 * Returns null when there is nothing to move to. A `currentSlug` that is not in
 * the queue (the reader tapped a track from another mood) resolves to the first
 * item on `direction = 1`.
 */
export function stepQueue(queue: readonly QueueItem[], currentSlug: string, direction: 1 | -1): QueueItem | null {
  if (queue.length === 0) return null;
  if (queue.length === 1) return queue[0] ?? null;
  const index = queue.findIndex((item) => item.slug === currentSlug);
  if (index === -1) return (direction === 1 ? queue[0] : queue[queue.length - 1]) ?? null;
  const next = (index + direction + queue.length) % queue.length;
  return queue[next] ?? null;
}
