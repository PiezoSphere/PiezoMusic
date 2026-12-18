// The three-place rule (AGENTS.md): a track field lives in shared/tracks.ts, in
// portal/src/content.config.ts and in a test. This is that test — it imports the
// schema the collection actually builds against and proves it accepts and
// rejects the same fixture matrix as validateTrack (REVIEW B18).
//
// `astro:content` is a virtual module only Astro's Vite plugin provides, so the
// import is mocked here. The `z` handed to the schema is real zod (the same
// major Astro 5 uses), which means the schema under test is the shipped one: the
// mock only supplies the two functions that define a collection.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { validateTrack } from '../shared/tracks.ts';

interface Fixture {
  id: string;
  data: Record<string, unknown>;
}

/** Entries the stand-in glob loader will hand to the collection's parseData. */
const fake = vi.hoisted(() => ({ entries: [] as Fixture[] }));

vi.mock('astro:content', async () => {
  // Astro's own zod (a declared dependency), not a transitively hoisted `zod`:
  // this is the same module `astro:content` re-exports `z` from.
  const { z } = await import('astro/zod');
  return { z, defineCollection: (config: unknown) => config };
});

vi.mock('astro/loaders', () => ({
  glob: () => ({
    name: 'fake-glob-loader',
    // The same seam as Astro's real glob loader: it receives the collection's
    // parseData and calls it with (id, raw data). That calls the loader wrapper
    // this test is about, without needing a build.
    load: async (context: { parseData: (entry: Fixture) => Promise<unknown> }) => {
      for (const entry of fake.entries) await context.parseData(entry);
    },
  }),
}));

type ContentConfig = typeof import('../portal/src/content.config.ts');

let contentConfig: ContentConfig;

beforeAll(async () => {
  contentConfig = await import('../portal/src/content.config.ts');
});

const SLUG = 'morning-haze';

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
  return { ...goodTrack(), [field]: value };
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


/** The schema Astro validates the collection with (no file name available). */
function collectionSchema(): { safeParse: (value: unknown) => { success: boolean } } {
  const collection = contentConfig.collections.tracks as unknown as {
    schema: { safeParse: (value: unknown) => { success: boolean } };
  };
  return collection.schema;
}

function collectionAccepts(raw: unknown): boolean {
  return collectionSchema().safeParse(raw).success;
}

/** A case is one fixture plus the file name it would be loaded from. */
interface Case {
  label: string;
  raw: Record<string, unknown>;
  file?: string;
  /** The rule needs the file name, which the collection schema never sees. */
  needsFile?: boolean;
}

const cases: Case[] = [
  // Accepted.
  { label: 'baseline walzer', raw: goodTrack() },
  { label: 'baseline embed', raw: goodEmbed() } as Case,
  { label: 'titleLocal present', raw: withField('titleLocal', 'Morgennebel') },
  { label: 'description present', raw: withField('description', 'A short listening note.') },
  { label: 'updatedOn present', raw: withField('updatedOn', '2025-12-16') },
  {
    label: 'tags need trimming, not rejecting',
    raw: withField('tags', [' lofi ', 'piano']),
  },
  // REVIEW B18 probes: every one of these used to pass the Zod gate.
  { label: 'walzer carrying embed', raw: withField('embed', { provider: 'bandcamp', url: 'https://bandcamp.com/x' }) },
  { label: 'embed carrying audio', raw: { ...goodEmbed(), audio: { url: 'http://localhost:4321/audio/morning-haze.mp3', bytes: 1, format: 'mp3' } } },
  { label: 'embed carrying songSource', raw: { ...goodEmbed(), songSource: 'songs/morning-haze.music.js' } },
  { label: 'missing tags', raw: (() => { const track = goodTrack(); delete track.tags; return track; })() },
  { label: 'slug differs from the file name', raw: goodTrack(), file: 'other-slug', needsFile: true },
  { label: 'songSource for another slug', raw: withField('songSource', 'songs/other.music.js'), needsFile: true },
  { label: 'songSource outside songs/', raw: withField('songSource', '../songs/morning-haze.music.js'), needsFile: true },
  { label: 'audio.url for another slug', raw: withNested('audio', 'url', 'http://localhost:4321/audio/other.mp3'), needsFile: true },
  { label: 'audio.url not a URL', raw: withNested('audio', 'url', '/audio/morning-haze.mp3') },
  { label: 'unknown top-level field', raw: withField('bitrate', 128) },
  { label: 'unknown nested audio field', raw: { ...goodTrack(), audio: { ...(goodTrack().audio as Record<string, unknown>), bitrate: 128 } } },
  { label: 'future createdOn', raw: withField('createdOn', '2999-01-01') },
  { label: 'updatedOn not a date', raw: withField('updatedOn', 'yesterday') },
  { label: 'updatedOn before createdOn', raw: withField('updatedOn', '2025-12-13') },
  { label: 'future license.checkedOn', raw: withNested('license', 'checkedOn', '2999-01-01') },
  // The older rules, kept here so one matrix covers both gates.
  { label: 'empty id', raw: withField('id', '') },
  { label: 'id with an underscore', raw: withField('id', 'pm_0001') },
  { label: 'slug in upper case', raw: withField('slug', 'Morning-Haze') },
  { label: 'empty title', raw: withField('title', '   ') },
  { label: 'title too long', raw: withField('title', 'x'.repeat(81)) },
  { label: 'blank description', raw: withField('description', '   ') },
  { label: 'description too long', raw: withField('description', 'x'.repeat(241)) },
  { label: 'unknown mood', raw: withField('mood', 'angry') },
  { label: 'bad language tag', raw: withField('language', 'English') },
  { label: 'tags as a string', raw: withField('tags', 'lofi') },
  { label: 'too many tags', raw: withField('tags', ['a', 'b', 'c', 'd', 'e', 'f', 'g']) },
  { label: 'duplicate tags', raw: withField('tags', ['lofi', 'lofi']) },
  { label: 'blank tag', raw: withField('tags', ['lofi', '  ']) },
  { label: 'tag too long', raw: withField('tags', ['x'.repeat(25)]) },
  { label: 'zero duration', raw: withField('durationSec', 0) },
  { label: 'fractional duration', raw: withField('durationSec', 12.5) },
  { label: 'duration over the cap', raw: withField('durationSec', 3601) },
  { label: 'duration as a string', raw: withField('durationSec', '168') },
  { label: 'aiLabel not a boolean', raw: withField('aiLabel', 'yes') },
  { label: 'createdOn not a date', raw: withField('createdOn', '14-12-2025') },
  { label: 'unknown kind', raw: withField('kind', 'upload') },
  { label: 'walzer without audio', raw: withField('audio', undefined) },
  { label: 'walzer without songSource', raw: withField('songSource', '') },
  { label: 'audio format not mp3', raw: withNested('audio', 'format', 'wav') },
  { label: 'audio bytes zero', raw: withNested('audio', 'bytes', 0) },
  { label: 'audio bytes fractional', raw: withNested('audio', 'bytes', 1.5) },
  { label: 'audio missing url', raw: withNested('audio', 'url', undefined) },
  { label: 'license missing', raw: withField('license', undefined) },
  { label: 'license.type empty', raw: withNested('license', 'type', '  ') },
  { label: 'license sourceUrl not a url', raw: withNested('license', 'sourceUrl', 'creativecommons.org') },
  { label: 'license checkedOn not a date', raw: withNested('license', 'checkedOn', 'yesterday') },
  { label: 'unknown nested license field', raw: withNested('license', 'note', 'checked by hand') },
  { label: 'embed without embed object', raw: (() => { const track = goodEmbed(); delete track.embed; return track; })() },
  { label: 'embed without a provider', raw: { ...goodEmbed(), embed: { url: 'https://bandcamp.com/EmbeddedPlayer/track=1' } } },
  { label: 'embed provider as a display name', raw: { ...goodEmbed(), embed: { provider: 'Bandcamp', url: 'https://bandcamp.com/x' } } },
  { label: 'embed url over plain http', raw: { ...goodEmbed(), embed: { provider: 'bandcamp', url: 'http://bandcamp.com/EmbeddedPlayer/track=1' } } },
  { label: 'embed url not a url', raw: { ...goodEmbed(), embed: { provider: 'bandcamp', url: 'bandcamp.com/track' } } },
];

describe('content.config.ts schema ↔ shared/tracks.ts validateTrack', () => {
  it('accepts every committed fixture with the schema the build uses', () => {
    const dir = 'content/tracks';
    const files = readdirSync(dir)
      .filter((name) => name.endsWith('.json'))
      .sort();
    expect(files.length).toBeGreaterThanOrEqual(5);
    for (const file of files) {
      const entry: unknown = JSON.parse(readFileSync(join(dir, file), 'utf8'));
      expect(collectionAccepts(entry), file).toBe(true);
      expect(validateTrack(entry, file.replace(/\.json$/, '')), file).toEqual([]);
    }
  });

  it('accepts and rejects the same matrix as validateTrack, per file name', () => {
    for (const { label, raw, file = SLUG } of cases) {
      const expected = validateTrack(raw, file).length === 0;
      const actual = contentConfig.trackSchema(file).safeParse(raw).success;
      expect(actual, label).toBe(expected);
    }
  });

  it('rejects the B18 probes through the collection schema, not only the factory', () => {
    // The collection schema cannot see the file name, so the rules that need it
    // are excluded here (the loader enforces them; see the next tests).
    const probes = cases.filter(({ needsFile }) => !needsFile);
    for (const { label, raw } of probes) {
      const expected = validateTrack(raw, SLUG).length === 0;
      expect(collectionAccepts(raw), label).toBe(expected);
    }
  });

  it('needs the loader to enforce slug == file name: the collection schema cannot', () => {
    // This is why content.config.ts wraps the glob loader instead of relying on
    // `.superRefine` alone: Astro's schema API never receives the entry id.
    expect(collectionAccepts(goodTrack())).toBe(true);
    expect(contentConfig.trackSchema('other-slug').safeParse(goodTrack()).success).toBe(false);
    expect(contentConfig.trackSchema(SLUG).safeParse(goodTrack()).success).toBe(true);
  });

  it('trims tags in the stored data, so the two gates cannot disagree about output', () => {
    const parsed = contentConfig.trackSchema(SLUG).safeParse(withField('tags', [' lofi ', 'piano ']));
    expect(parsed.success).toBe(true);
    expect(parsed.success ? (parsed.data as { tags: string[] }).tags : []).toEqual(['lofi', 'piano']);
  });
});

describe('the tracks loader (file name threading)', () => {
  it('loads the entry when slug matches the file name', async () => {
    fake.entries = [{ id: SLUG, data: goodTrack() }];
    const seen: string[] = [];
    await expect(
      contentConfig.tracksLoader.load({
        // The wrapper replaces parseData; this is the schema pass it hands to.
        parseData: async (entry: Fixture) => {
          seen.push(entry.id);
          return entry.data;
        },
      } as unknown as Parameters<typeof contentConfig.tracksLoader.load>[0]),
    ).resolves.toBeUndefined();
    expect(seen).toEqual([SLUG]);
  });

  it('fails the build when the slug disagrees with the file name, naming the file', async () => {
    fake.entries = [{ id: 'other-slug', data: { ...goodTrack(), slug: SLUG } }];
    await expect(
      contentConfig.tracksLoader.load({
        parseData: async (entry: Fixture) => entry.data,
      } as unknown as Parameters<typeof contentConfig.tracksLoader.load>[0]),
    ).rejects.toThrow(/content\/tracks\/other-slug\.json:[\s\S]*slug must equal the file name/);
  });

  it('fails on a future date before Astro stores the entry', async () => {
    fake.entries = [{ id: SLUG, data: withField('createdOn', '2999-01-01') }];
    await expect(
      contentConfig.tracksLoader.load({
        parseData: async (entry: Fixture) => entry.data,
      } as unknown as Parameters<typeof contentConfig.tracksLoader.load>[0]),
    ).rejects.toThrow(/createdOn must not be in the future/);
  });
});
