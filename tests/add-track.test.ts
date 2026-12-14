import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { cataloguedSlugs, slugError, stepsFor } from '../tools/add-track.mjs';

// `npm run add:track -- <slug>` (tools/add-track.mjs). The happy path shells out
// to the music lane's renderer, so it is not run here: this suite pins the parts
// that decide *whether* it runs — slug validation, the step order, and the CLI's
// refusal paths (exit non-zero with a message, never a silent pass).
const SONGS = readdirSync('songs').filter((name) => name.endsWith('.music.js'));
const slugOf = (file: string): string => file.slice(0, -'.music.js'.length);

const run = (args: string[]) =>
  spawnSync(process.execPath, ['tools/add-track.mjs', ...args], { encoding: 'utf8' });

describe('add:track slug validation', () => {
  it('accepts the slugs the catalog already uses', () => {
    for (const slug of cataloguedSlugs()) expect(slugError(slug), slug).toBeNull();
  });

  it.each([
    ['', 'empty'],
    ['Rain On The Coromandel', 'spaces and capitals'],
    ['rain_on_the_coromandel', 'underscores'],
    ['-rain', 'leading hyphen'],
    ['rain-', 'trailing hyphen'],
    ['rain--on', 'double hyphen'],
    ['rain.on', 'dot'],
    ['a'.repeat(65), 'too long'],
  ])('rejects %j (%s)', (slug) => {
    expect(slugError(slug)).not.toBeNull();
  });

  it('accepts a 64-character slug and a single word', () => {
    expect(slugError('a'.repeat(64))).toBeNull();
    expect(slugError('rain')).toBeNull();
    expect(slugError('track-2')).toBeNull();
  });
});

describe('add:track step order', () => {
  const steps = stepsFor('my-new-track');
  const ids = steps.map((step) => step.id);

  it('gates before it renders, and checks the render before it writes the catalog', () => {
    expect(ids).toEqual(['licence', 'render', 'check', 'catalog-diff', 'catalog-write', 'names']);
  });

  it('runs the identity gate after the write, and rolls the file back if it fails', () => {
    // `names` has to see the new file to gate it, so it runs last - and the CLI
    // removes content/tracks/<slug>.json when either the write or the gate fails,
    // which is what keeps a failed run from leaving the catalog dirty (it used to
    // leave the file behind and block the re-run with its own precondition).
    expect(ids.indexOf('names')).toBeGreaterThan(ids.indexOf('catalog-write'));
    const source = readFileSync('tools/add-track.mjs', 'utf8');
    expect(source).toMatch(/step\.id === 'catalog-write' \|\| step\.id === 'names'/);
    expect(source).toMatch(/rmSync\(json, \{ force: true \}\)/);
  });

  it('calls every music tool with the slug and never invents a flag they do not have', () => {
    for (const step of steps) {
      if (!step.args.join(' ').includes('tools/music/')) continue;
      expect(step.args).toContain('my-new-track');
    }
    // The catalog is printed before it is written: the diff is what a reviewer
    // reads, and an unread --write is how a wrong duration ships.
    expect(steps.find((step) => step.id === 'catalog-diff')?.args).not.toContain('--write');
    expect(steps.find((step) => step.id === 'catalog-write')?.args).toContain('--write');
  });

  it('has exactly one step that changes a tracked file', () => {
    expect(steps.filter((step) => step.args.includes('--write')).map((step) => step.id)).toEqual(['catalog-write']);
  });
});

describe('add:track CLI', () => {
  it('refuses to run without arguments, with usage and exit 2', () => {
    const result = run([]);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('usage: npm run add:track');
  });

  it('rejects an unknown option instead of ignoring it', () => {
    const result = run([SONGS[0] ? slugOf(SONGS[0]) : 'x', '--force']);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('unknown option');
  });

  it('rejects an unusable slug before touching any file', () => {
    const result = run(['Not A Slug', '--dry-run']);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('is not a usable slug');
  });

  it('says which file to write when the song does not exist', () => {
    const result = run(['no-such-song-anywhere', '--dry-run']);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('songs/no-such-song-anywhere.music.js does not exist');
  });

  it('refuses to re-add a track that is already catalogued, and names the re-render command', () => {
    const existing = cataloguedSlugs()[0] ?? '';
    expect(existing).not.toBe('');
    const result = run([existing, '--dry-run']);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain(`content/tracks/${existing}.json already exists`);
    expect(result.stderr).toContain('music:render');
  });

  it('runs no gate at all when the preconditions fail (nothing was rendered or written)', () => {
    for (const args of [['no-such-song-anywhere', '--dry-run'], [cataloguedSlugs()[0] ?? 'x', '--dry-run']]) {
      const result = run(args);
      expect(result.status).toBe(1);
      expect(result.stdout).not.toContain('step 1/');
      expect(result.stdout).not.toContain('add:track ok');
    }
  });
});
