import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  DEFAULT_AUDIO_ORIGIN,
  MOOD_LABELS,
  MOODS,
  MOOD_TINTS,
  TILT_CLASSES,
  audioOriginFromEnv,
  audioSrc,
  fnv1a,
  formatDuration,
  moodInProse,
  moodIndexOf,
  moodsWithTracks,
  relatedTracks,
  seededRandom,
  sentenceList,
  slugTilt,
  TILT_DEGREES,
  validateTrack,
} from '../shared/tracks.ts';

/** The valid baseline: every rejection below is one field away from this. */
function goodTrack(): Record<string, unknown> {
  return {
    id: 'pm-0001',
    slug: 'morning-haze',
    title: 'Morning Haze',
    mood: 'chill',
    language: 'en',
    tags: ['lofi', 'piano'],
    durationSec: 168,
    kind: 'walzer',
    audio: { url: 'http://localhost:4321/audio/morning-haze.mp3', bytes: 2688000, format: 'mp3' },
    license: {
      type: 'CC0-1.0',
      sourceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
      checkedOn: '2025-12-14',
    },
    songSource: 'songs/morning-haze.music.js',
    aiLabel: true,
    createdOn: '2025-12-14',
  };
}

function withField(field: string, value: unknown): Record<string, unknown> {
  const track = goodTrack();
  track[field] = value;
  return track;
}

function withNested(outer: string, inner: string, value: unknown): Record<string, unknown> {
  const track = goodTrack();
  const record = track[outer] as Record<string, unknown>;
  record[inner] = value;
  return track;
}

/** The embed shape of the same baseline: no audio, no song source, a ledger id. */
function goodEmbed(): Record<string, unknown> {
  const track = goodTrack();
  delete track.audio;
  delete track.songSource;
  return { ...track, kind: 'embed', embed: { provider: 'bandcamp', url: 'https://bandcamp.com/EmbeddedPlayer/track=1' } };
}

function withEmbed(patch: Record<string, unknown>): Record<string, unknown> {
  const track = goodEmbed();
  track.embed = { ...(track.embed as Record<string, unknown>), ...patch };
  return track;
}

describe('track schema validation', () => {
  it('accepts the baseline track', () => {
    expect(validateTrack(goodTrack(), 'morning-haze')).toEqual([]);
  });

  it('accepts every committed fixture, with its slug matching the file name', () => {
    const dir = 'content/tracks';
    const files = readdirSync(dir)
      .filter((name) => name.endsWith('.json'))
      .sort();
    expect(files.length).toBeGreaterThanOrEqual(5);
    for (const file of files) {
      const slug = file.replace(/\.json$/, '');
      const entry: unknown = JSON.parse(readFileSync(join(dir, file), 'utf8'));
      expect(validateTrack(entry, slug), file).toEqual([]);
    }
  });

  it('rejects a value that is not an object', () => {
    for (const value of [null, 42, 'track', [], undefined]) {
      expect(validateTrack(value).length, String(value)).toBeGreaterThan(0);
    }
  });

  // One case per rule, so a regression names the field it lost.
  const rejects: [string, Record<string, unknown>][] = [
    ['missing id', withField('id', '')],
    ['id with an underscore', withField('id', 'pm_0001')],
    ['id too long', withField('id', `a${'-b'.repeat(40)}`)],
    ['missing slug', withField('slug', '')],
    ['slug in upper case', withField('slug', 'Morning-Haze')],
    ['empty title', withField('title', '   ')],
    ['title too long', withField('title', 'x'.repeat(81))],
    ['unknown mood', withField('mood', 'angry')],
    ['mood not a string', withField('mood', 3)],
    ['bad language tag', withField('language', 'English')],
    ['tags not an array', withField('tags', 'lofi')],
    ['too many tags', withField('tags', ['a', 'b', 'c', 'd', 'e', 'f', 'g'])],
    ['duplicate tags', withField('tags', ['lofi', 'lofi'])],
    ['empty tag', withField('tags', ['lofi', '  '])],
    ['tag too long', withField('tags', ['x'.repeat(25)])],
    ['zero duration', withField('durationSec', 0)],
    ['fractional duration', withField('durationSec', 12.5)],
    ['duration over the cap', withField('durationSec', 3601)],
    ['duration as a string', withField('durationSec', '168')],
    ['aiLabel not a boolean', withField('aiLabel', 'yes')],
    ['createdOn not a date', withField('createdOn', '14-12-2025')],
    ['unknown kind', withField('kind', 'upload')],
    ['walzer without audio', withField('audio', undefined)],
    ['walzer without songSource', withField('songSource', '')],
    ['walzer songSource for another slug', withField('songSource', 'songs/other.music.js')],
    ['walzer audio format not mp3', withNested('audio', 'format', 'wav')],
    ['walzer audio bytes zero', withNested('audio', 'bytes', 0)],
    ['walzer audio url for another slug', withNested('audio', 'url', 'http://localhost:4321/audio/other.mp3')],
    ['walzer audio url not http', withNested('audio', 'url', '/audio/morning-haze.mp3')],
    ['license missing', withField('license', undefined)],
    ['license sourceUrl not a url', withNested('license', 'sourceUrl', 'creativecommons.org')],
    ['license checkedOn not a date', withNested('license', 'checkedOn', 'yesterday')],
    ['embed kind with audio', { ...goodTrack(), kind: 'embed' }],
    // B18: the Zod gate used to strip these before this validator saw them.
    ['unknown top-level field', { ...goodTrack(), bitrate: 128 }],
    ['unknown field on a walzer', { ...goodTrack(), embed: { provider: 'bandcamp', url: 'https://bandcamp.com/EmbeddedPlayer/track=1' } }],
    ['unknown nested audio field', { ...goodTrack(), audio: { ...(goodTrack().audio as Record<string, unknown>), bitrate: 128 } }],
    ['unknown nested license field', withNested('license', 'note', 'checked by hand')],
    ['future createdOn', withField('createdOn', '2999-01-01')],
    ['future license checkedOn', withNested('license', 'checkedOn', '2999-01-01')],
  ];

  for (const [label, track] of rejects) {
    it(`rejects ${label}`, () => {
      expect(validateTrack(track, 'morning-haze').length, label).toBeGreaterThan(0);
    });
  }

  it('rejects a slug that does not match the file name', () => {
    expect(validateTrack(goodTrack(), 'other-slug').length).toBeGreaterThan(0);
  });

  it('accepts today’s date but not tomorrow’s', () => {
    // Content dates are authored by hand; a future one is a typo, not a plan.
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    expect(validateTrack(withField('createdOn', today), 'morning-haze')).toEqual([]);
    expect(validateTrack(withField('createdOn', tomorrow), 'morning-haze').length).toBeGreaterThan(0);
  });

  it('names an unknown field, so a mistyped key fails the build', () => {
    const errors = validateTrack({ ...goodTrack(), tittle: 'typo' }, 'morning-haze');
    expect(errors.some((error) => error.includes('unknown field "tittle"'))).toBe(true);
  });

  it('accepts a well-formed embed track and rejects a half-formed one', () => {
    expect(validateTrack(goodEmbed(), 'morning-haze')).toEqual([]);
    expect(validateTrack({ ...goodEmbed(), embed: { provider: '', url: 'nope' } }, 'morning-haze').length).toBeGreaterThan(0);
  });

  // SPEC §6/§8: an embed track carries a provider id from content/providers.json
  // and an https URL, and never an audio file or a song source.
  const embedRejects: [string, Record<string, unknown>][] = [
    ['embed without a provider', withEmbed({ provider: undefined })],
    ['embed without a url', withEmbed({ url: undefined })],
    ['embed provider as a display name', withEmbed({ provider: 'Bandcamp' })],
    ['embed provider with an underscore', withEmbed({ provider: 'band_camp' })],
    ['embed url over plain http', withEmbed({ url: 'http://bandcamp.com/EmbeddedPlayer/track=1' })],
    ['embed url not a url', withEmbed({ url: 'bandcamp.com/track' })],
    ['embed carrying songSource', { ...goodEmbed(), songSource: 'songs/morning-haze.music.js' }],
    ['embed carrying audio', { ...goodEmbed(), audio: { url: 'http://localhost:4321/audio/morning-haze.mp3', bytes: 1, format: 'mp3' } }],
    ['embed with no embed object', { ...goodEmbed(), embed: undefined }],
  ];

  for (const [label, track] of embedRejects) {
    it(`rejects ${label}`, () => {
      expect(validateTrack(track, 'morning-haze').length, label).toBeGreaterThan(0);
    });
  }

  it('reports the slug it was given, so a build failure names the file', () => {
    const errors = validateTrack(withField('mood', 'angry'), 'morning-haze');
    expect(errors[0]?.startsWith('morning-haze: ')).toBe(true);
  });
});

describe('deterministic helpers', () => {
  it('fnv1a matches the published FNV-1a 32-bit vectors', () => {
    expect(fnv1a('')).toBe(2166136261);
    expect(fnv1a('a')).toBe(3826002220);
    expect(fnv1a('foobar')).toBe(0xbf9cf968);
  });

  it('seededRandom is reproducible and inside [0, 1)', () => {
    const a = seededRandom(12345);
    const b = seededRandom(12345);
    for (let i = 0; i < 100; i++) {
      const value = a();
      expect(value).toBe(b());
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
    expect(seededRandom(1)()).not.toBe(seededRandom(2)());
  });

  it('tilt is never 0 degrees: no class in the list is a flat card', () => {
    // The five-class list had a 0deg entry, and 3 of the 5 catalog cards landed
    // on it, so the tilt device was invisible on most of the page.
    expect(TILT_CLASSES.length).toBe(4);
    expect(TILT_DEGREES).toEqual([-1, -0.5, 0.5, 1]);
    // Widened on purpose: the literal type no longer contains 0, so the
    // comparison is only meaningful against a plain number list.
    expect((TILT_DEGREES as readonly number[]).includes(0)).toBe(false);
    const used = new Set<string>();
    for (let i = 0; i < 400; i++) used.add(slugTilt(`track-${i}`));
    expect([...used].sort()).toEqual([...TILT_CLASSES].sort());
    for (const [index] of TILT_CLASSES.entries()) expect(TILT_DEGREES[index]).not.toBe(0);
  });

  it('alternates the tilt sign along a row when the card index is known', () => {
    // Rails and grids pass the card's index, so adjacent cards lean opposite
    // ways: the device is visible on every row instead of whatever the hash says.
    for (const slug of ['morning-haze', 'paper-lanterns', 'quiet-desk']) {
      expect(slugTilt(slug, 0)).toBe('tilt-a');
      expect(slugTilt(slug, 1)).toBe('tilt-e');
      expect(slugTilt(slug, 2)).toBe('tilt-a');
      expect(slugTilt(slug, 3)).toBe('tilt-e');
      // Same slug, different position: the position wins, because the row is
      // what the reader sees.
      expect(slugTilt(slug, 0)).not.toBe(slugTilt(slug, 1));
    }
    const degrees = new Map(TILT_CLASSES.map((cls, i) => [cls, TILT_DEGREES[i] as number]));
    for (let i = 0; i + 1 < 12; i++) {
      const a = degrees.get(slugTilt('some-track', i)) as number;
      const b = degrees.get(slugTilt('some-track', i + 1)) as number;
      expect(Math.sign(a)).toBe(-Math.sign(b));
    }
  });

  it('slugTilt without an index is stable per slug', () => {
    for (const slug of ['morning-haze', 'rain-on-the-coromandel', 'sunday-bazaar']) {
      expect(slugTilt(slug)).toBe(slugTilt(slug));
      expect(TILT_CLASSES).toContain(slugTilt(slug));
    }
  });

  it('sentenceList writes a list as a sentence', () => {
    expect(sentenceList(['lofi', 'rain', 'swung'])).toBe('lofi, rain and swung');
    expect(sentenceList(['lofi', 'rain'])).toBe('lofi and rain');
    expect(sentenceList(['lofi'])).toBe('lofi');
    expect(sentenceList([])).toBe('');
    expect(sentenceList([' lofi ', ''])).toBe('lofi');
  });

  it('moodInProse takes the label out of ALL CAPS', () => {
    expect(moodInProse('CHILL')).toBe('Chill');
    expect(moodInProse('WORKOUT')).toBe('Workout');
    for (const mood of MOODS) expect(moodInProse(MOOD_LABELS[mood])).not.toBe(MOOD_LABELS[mood]);
  });

  it('moodIndexOf follows the canonical mood order', () => {
    expect(MOODS.map((mood) => moodIndexOf(mood))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(moodIndexOf('chill')).toBe(0);
    expect(moodIndexOf('sleep')).toBe(7);
  });

  it('moodsWithTracks returns the populated moods in canonical order', () => {
    expect(moodsWithTracks([])).toEqual([]);
    expect(moodsWithTracks([{ mood: 'sleep' }, { mood: 'chill' }, { mood: 'chill' }])).toEqual(['chill', 'sleep']);
    // The committed catalog: the home page and the mood chips link to exactly this.
    const dir = 'content/tracks';
    const fixtures = readdirSync(dir)
      .filter((name) => name.endsWith('.json'))
      .map((name) => JSON.parse(readFileSync(join(dir, name), 'utf8')) as { mood: string });
    const populated = moodsWithTracks(fixtures);
    expect(populated.length).toBeGreaterThan(0);
    expect(populated).toEqual(MOODS.filter((mood) => fixtures.some((track) => track.mood === mood)));
    // Every mood being populated is a goal, not an invariant (SPEC §6 trims the
    // set later), so the gate is only that the two orders agree.
  });

  it('formatDuration renders m:ss and clamps junk', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(7)).toBe('0:07');
    expect(formatDuration(59.6)).toBe('1:00');
    expect(formatDuration(65)).toBe('1:05');
    expect(formatDuration(180)).toBe('3:00');
    expect(formatDuration(3600)).toBe('60:00');
    expect(formatDuration(-4)).toBe('0:00');
    expect(formatDuration(Number.NaN)).toBe('0:00');
    expect(formatDuration(Number.POSITIVE_INFINITY)).toBe('0:00');
  });
});

describe('audio origins', () => {
  it('falls back to the local default for missing, blank or unusable values', () => {
    expect(audioOriginFromEnv(undefined)).toBe(DEFAULT_AUDIO_ORIGIN);
    expect(audioOriginFromEnv(null)).toBe(DEFAULT_AUDIO_ORIGIN);
    expect(audioOriginFromEnv('   ')).toBe(DEFAULT_AUDIO_ORIGIN);
    expect(audioOriginFromEnv('not a url')).toBe(DEFAULT_AUDIO_ORIGIN);
    expect(audioOriginFromEnv('ftp://cdn.example/audio')).toBe(DEFAULT_AUDIO_ORIGIN);
  });

  it('keeps a valid origin and strips trailing slashes', () => {
    expect(audioOriginFromEnv('https://audio.example.com/pm/')).toBe('https://audio.example.com/pm');
    expect(audioOriginFromEnv(' https://audio.example.com/pm ')).toBe('https://audio.example.com/pm');
    expect(audioOriginFromEnv(DEFAULT_AUDIO_ORIGIN)).toBe(DEFAULT_AUDIO_ORIGIN);
  });

  it('audioSrc joins with exactly one slash', () => {
    expect(audioSrc('https://audio.example.com/pm', 'morning-haze')).toBe('https://audio.example.com/pm/morning-haze.mp3');
    expect(audioSrc('https://audio.example.com/pm/', 'morning-haze')).toBe('https://audio.example.com/pm/morning-haze.mp3');
  });
});

describe('related tracks', () => {
  const track = (slug: string, mood: string, language: string, tags: string[]) => ({ slug, mood, language, tags });

  it('ranks mood, then language, then shared tags, and never returns itself', () => {
    const current = track('a', 'chill', 'en', ['lofi', 'piano']);
    const sameMood = track('b', 'chill', 'xx', []);
    const sameLanguage = track('c', 'happy', 'en', []);
    const sharedTags = track('d', 'happy', 'xx', ['lofi', 'piano']);
    const unrelated = track('e', 'sad', 'xx', []);
    const ranked = relatedTracks([current, sameMood, sameLanguage, sharedTags, unrelated], current);
    // b wins on mood (4); c and d tie on 2 (language vs two shared tags) and
    // break on slug, so the order is reproducible.
    expect(ranked.map((item) => item.slug)).toEqual(['b', 'c', 'd']);
    expect(ranked.map((item) => item.slug)).not.toContain('a');
  });

  it('is stable for equal scores and respects the limit', () => {
    const current = track('a', 'focus', 'en', []);
    const peers = [track('z', 'focus', 'xx', []), track('m', 'focus', 'xx', []), track('b', 'focus', 'xx', [])];
    expect(relatedTracks([current, ...peers], current).map((item) => item.slug)).toEqual(['b', 'm', 'z']);
    expect(relatedTracks([current, ...peers], current, 2)).toHaveLength(2);
  });

  it('returns nothing when no other track shares a mood, language or tag', () => {
    const current = track('a', 'chill', 'en', ['lofi']);
    expect(relatedTracks([current, track('b', 'sad', 'xx', ['night'])], current)).toEqual([]);
  });
});

describe('mood tints', () => {
  // The CSS is the shipped truth (the chips and covers read it), so the dark
  // palette is checked where it lives. Light values must also still match
  // MOOD_TINTS in shared/tracks.ts, or cover art and CSS would disagree.
  const css = readFileSync('portal/src/styles/tokens.css', 'utf8');
  const found = [...css.matchAll(/--mood-([a-z]+):\s*(#[0-9A-Fa-f]{6})/g)].map((match) => ({
    mood: match[1] as string,
    hex: (match[2] as string).toUpperCase(),
  }));
  const light = found.slice(0, MOODS.length);
  const dark = found.slice(MOODS.length);

  it('declares both palettes for all eight moods', () => {
    expect(light).toHaveLength(8);
    expect(dark).toHaveLength(8);
    expect(light.map((entry) => entry.mood)).toEqual([...MOODS]);
    expect(dark.map((entry) => entry.mood)).toEqual([...MOODS]);
  });

  it('light values match the shared mood tints used by the cover art', () => {
    for (const entry of light) {
      expect(entry.hex, entry.mood).toBe(MOOD_TINTS[entry.mood as keyof typeof MOOD_TINTS]);
    }
  });

  it('dark values stay distinguishable: every pair differ by more than 8 per channel', () => {
    const channels = (hex: string): number[] => [1, 3, 5].map((index) => Number.parseInt(hex.slice(index, index + 2), 16));
    for (let i = 0; i < dark.length; i++) {
      for (let j = i + 1; j < dark.length; j++) {
        const a = channels(dark[i]!.hex);
        const b = channels(dark[j]!.hex);
        const spread = Math.max(...a.map((value, index) => Math.abs(value - (b[index] ?? 0))));
        expect(spread, `${dark[i]!.mood} vs ${dark[j]!.mood}`).toBeGreaterThan(8);
      }
    }
  });
});
