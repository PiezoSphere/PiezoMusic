import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { fileURLToPath } from 'node:url';
import { MOODS, PROVIDER_ID, TRACK_LIMITS, validateTrack } from '../../shared/tracks.ts';

// SPEC §6: one JSON file per track, at the repo root (content/tracks/), not
// inside the portal project. The absolute base keeps the loader independent of
// the working directory (npm run build runs from the repo root with --root
// portal, so a relative base would be ambiguous).
const TRACKS_DIR = fileURLToPath(new URL('../../content/tracks', import.meta.url));

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD');
const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{1,63}$/, 'must be a lowercase slug');

// Shape and types live here (the collection needs a schema); the cross-field
// rules live in shared/tracks.ts and are re-run below, so a JSON file cannot
// satisfy one gate and fail the other. Vocabulary (MOODS, limits) is imported
// rather than repeated.
const common = {
  id: z.string().min(1).max(TRACK_LIMITS.id),
  slug,
  title: z.string().min(1).max(TRACK_LIMITS.title),
  titleLocal: z.string().min(1).max(TRACK_LIMITS.titleLocal).optional(),
  mood: z.enum(MOODS),
  language: z.string().regex(/^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/, 'must be a BCP-47 style tag'),
  tags: z.array(z.string().min(1).max(TRACK_LIMITS.tag)).max(TRACK_LIMITS.tags).default([]),
  durationSec: z.number().int().min(1).max(TRACK_LIMITS.durationSec),
  license: z.object({
    type: z.string().min(1),
    sourceUrl: z.string().url(),
    checkedOn: date,
  }),
  aiLabel: z.boolean(),
  createdOn: date,
};

const walzer = z.object({
  ...common,
  kind: z.literal('walzer'),
  audio: z.object({
    url: z.string().url(),
    bytes: z.number().int().positive(),
    format: z.literal('mp3'),
  }),
  songSource: z.string().startsWith('songs/'),
});

const embed = z.object({
  ...common,
  kind: z.literal('embed'),
  embed: z.object({
    // A provider id from content/providers.json, not a display name (ADR-011).
    provider: z.string().regex(PROVIDER_ID, 'must be a provider id from content/providers.json'),
    // https only: the site is served over https, so a plain-http player is mixed content.
    url: z.string().url().startsWith('https://', 'must be https'),
  }),
});

const schema = z
  .discriminatedUnion('kind', [walzer, embed])
  .superRefine((value, ctx) => {
    for (const message of validateTrack(value)) ctx.addIssue({ code: z.ZodIssueCode.custom, message });
  });

const tracks = defineCollection({
  loader: glob({
    pattern: '**/*.json',
    base: TRACKS_DIR,
    // The file name is the slug (SPEC §6); the loader's id is used as the route.
    generateId: ({ entry }) => entry.replace(/\.json$/, ''),
  }),
  schema,
});

export const collections = { tracks };
