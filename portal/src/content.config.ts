import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import type { LoaderContext, ParseDataOptions } from 'astro/loaders';
import { fileURLToPath } from 'node:url';
import { MOODS, PROVIDER_ID, TRACK_LIMITS, TRACK_PATTERNS, validateTrack } from '../../shared/tracks.ts';

// SPEC §6: one JSON file per track, at the repo root (content/tracks/), not
// inside the portal project. The absolute base keeps the loader independent of
// the working directory (npm run build runs from the repo root with --root
// portal, so a relative base would be ambiguous).
const TRACKS_DIR = fileURLToPath(new URL('../../content/tracks', import.meta.url));

// The three-place rule (AGENTS.md): the field vocabulary and the patterns come
// from shared/tracks.ts, the shape lives here, and tests/schema-sync.test.ts
// proves the two gates accept and reject the same files.
//
// The two gates are not duplicates: Zod owns *shape* (types, ranges, unknown
// keys, the required `tags` array) and shared/tracks.ts owns the *cross-field*
// rules (slug equals the file name, the audio URL targets that slug, a walzer
// carries no embed, dates are not in the future). The schema deliberately runs
// validateTrack on the *parsed* value, so a rule that only exists in one gate
// shows up as a schema/validator disagreement in the parity test.
const date = z.string().trim().regex(TRACK_PATTERNS.date, 'must be YYYY-MM-DD');
const slugPattern = z.string().trim().regex(TRACK_PATTERNS.slug, 'must be a lowercase slug');

const common = {
  id: slugPattern.max(TRACK_LIMITS.id),
  slug: slugPattern,
  title: z.string().trim().min(1).max(TRACK_LIMITS.title),
  description: z.string().trim().min(1).max(TRACK_LIMITS.description).optional(),
  titleLocal: z.string().trim().min(1).max(TRACK_LIMITS.titleLocal).optional(),
  mood: z.enum(MOODS),
  language: z.string().trim().regex(TRACK_PATTERNS.language, 'must be a BCP-47 style tag'),
  // Required, no `.default([])`: a missing array is a content bug, and a default
  // would let the Zod gate accept a file shared/tracks.ts rejects (B18).
  tags: z.array(z.string().trim().min(1).max(TRACK_LIMITS.tag)).max(TRACK_LIMITS.tags),
  durationSec: z.number().int().min(1).max(TRACK_LIMITS.durationSec),
  license: z
    .object({
      type: z.string().trim().min(1),
      sourceUrl: z.string().trim().regex(TRACK_PATTERNS.httpUrl, 'must be an http(s) URL'),
      checkedOn: date,
    })
    .strict(),
  aiLabel: z.boolean(),
  createdOn: date,
  updatedOn: date.optional(),
};

const walzer = z
  .object({
    ...common,
    kind: z.literal('walzer'),
    audio: z
      .object({
        url: z.string().trim().regex(TRACK_PATTERNS.httpUrl, 'must be an http(s) URL'),
        bytes: z.number().int().positive(),
        format: z.literal('mp3'),
      })
      .strict(),
    // The exact `songs/<slug>.music.js` rule needs the file name, so it is a
    // cross-field rule in shared/tracks.ts rather than a pattern here.
    songSource: z.string().trim().min(1),
  })
  .strict(); // `.strict()` is what rejects `embed` on a walzer: a non-strict
// object would strip the key before validateTrack ever saw it (B18's drift).

const embed = z
  .object({
    ...common,
    kind: z.literal('embed'),
    embed: z
      .object({
        // A provider id from content/providers.json, not a display name (ADR-011).
        provider: z.string().trim().regex(PROVIDER_ID, 'must be a provider id from content/providers.json'),
        // https only: the site is served over https, so a plain-http player is mixed content.
        url: z.string().trim().regex(TRACK_PATTERNS.httpUrl, 'must be an http(s) URL').startsWith('https://', 'must be https'),
      })
      .strict(),
  })
  .strict();

/**
 * The schema for one track file. `fileSlug` is the file name without `.json`
 * (SPEC §6); the collection schema cannot see it, so the loader threads it in.
 * Tests use the same factory with a slug to prove the rule.
 */
export function trackSchema(fileSlug = '') {
  return z
    .discriminatedUnion('kind', [walzer, embed])
    .superRefine((value, ctx) => {
      for (const message of validateTrack(value, fileSlug)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message });
      }
    });
}

const schema = trackSchema();

const baseLoader = glob({
  pattern: '**/*.json',
  base: TRACKS_DIR,
  // The file name is the slug (SPEC §6); the loader's id is used as the route.
  generateId: ({ entry }) => entry.replace(/\.json$/, ''),
});

/**
 * The glob loader hands the entry id (the file name) to `parseData`, but the
 * collection schema never receives it. So the file-name rule is enforced here,
 * on the raw file, before Astro's schema runs: a track whose `slug` disagrees
 * with its file name fails the build instead of shipping at one URL and
 * claiming another.
 */
export const tracksLoader = {
  name: 'tracks-json',
  load: async (context: LoaderContext): Promise<void> => {
    await baseLoader.load({
      ...context,
      parseData: async <TData extends Record<string, unknown>>(entry: ParseDataOptions<TData>): Promise<TData> => {
        const problems = validateTrack(entry.data, entry.id);
        if (problems.length > 0) {
          throw new Error(`content/tracks/${entry.id}.json:\n  ${problems.join('\n  ')}`);
        }
        return context.parseData(entry);
      },
    });
  },
};

const tracks = defineCollection({
  loader: tracksLoader,
  schema,
});

export const collections = { tracks };
