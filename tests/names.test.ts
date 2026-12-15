import { describe, expect, it } from 'vitest';
import { auditNames, readCatalog } from '../tools/names.mjs';

/** One catalog file, as the CLI reads it: `{ name, text }`. */
function entry(name: string, body: Record<string, unknown> | string): { name: string; text: string } {
  return { name, text: typeof body === 'string' ? body : JSON.stringify(body) };
}

/** A track JSON that passes the identity rules. */
function track(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'pm-0001',
    slug: 'copper-kettle-hour',
    title: 'Copper Kettle Hour',
    kind: 'walzer',
    audio: { url: 'https://audio.example/audio/copper-kettle-hour.mp3' },
    tags: ['kettle'],
    ...overrides,
  };
}

function problems(entries: { name: string; text: string }[]): string {
  return auditNames(entries).problems.join('\n');
}

describe('the catalog identity gate', () => {
  it('accepts one valid track', () => {
    expect(auditNames([entry('copper-kettle-hour.json', track())]).problems).toEqual([]);
  });

  it('accepts an embed track, which has no audio URL to match', () => {
    const embed = entry('borrowed-light.json', {
      id: 'pm-0002',
      slug: 'borrowed-light',
      title: 'Borrowed Light',
      kind: 'embed',
      embed: { provider: 'bandcamp', url: 'https://bandcamp.com/EmbeddedPlayer/x' },
    });
    expect(problems([embed])).toBe('');
  });

  it('passes the committed catalog', () => {
    const result = auditNames(readCatalog());
    expect(result.problems).toEqual([]);
    expect(result.files).toBeGreaterThanOrEqual(35);
  });

  it('fails an empty catalog: zero files must never look like a pass', () => {
    expect(problems([])).toContain('holds no track JSON files');
  });

  it('fails unreadable JSON and a non-object body', () => {
    expect(problems([entry('a.json', '{"id":')])).toContain('a.json: not valid JSON');
    expect(problems([entry('a.json', '[1,2]')])).toContain('a.json: must be a JSON object');
    expect(problems([entry('a.json', 'null')])).toContain('a.json: must be a JSON object');
  });

  it('fails a slug that does not equal the file name (SPEC §6)', () => {
    expect(problems([entry('other-name.json', track())])).toContain('slug "copper-kettle-hour" must equal the file name "other-name"');
  });

  it('fails a missing id, slug or title', () => {
    for (const field of ['id', 'slug', 'title']) {
      expect(problems([entry('copper-kettle-hour.json', track({ [field]: undefined }))]), field).toContain(`${field} is missing`);
    }
    expect(problems([entry('copper-kettle-hour.json', track({ title: '   ' }))])).toContain('title is missing');
  });

  it('fails duplicate ids, slugs and titles, case-insensitively', () => {
    const second = (overrides: Record<string, unknown>) => entry('second-song.json', track({ slug: 'second-song', id: 'pm-0002', title: 'Second Song', ...overrides }));
    expect(problems([entry('copper-kettle-hour.json', track()), second({ id: 'PM-0001' })])).toContain('duplicate id');
    expect(problems([entry('copper-kettle-hour.json', track()), second({ title: 'copper kettle hour' })])).toContain('duplicate title');
    // Two files cannot share a slug because the file name is the slug, but a
    // slug field that matches its own file is still checked for uniqueness.
    expect(problems([entry('copper-kettle-hour.json', track()), second({ slug: 'copper-kettle-hour' })])).toContain(
      'second-song.json: slug "copper-kettle-hour" must equal the file name "second-song"',
    );
  });

  it('fails a walzer audio URL that does not end with the slug', () => {
    expect(
      problems([entry('copper-kettle-hour.json', track({ audio: { url: 'https://audio.example/audio/other.mp3' } }))]),
    ).toContain('audio.url must end with /copper-kettle-hour.mp3');
    expect(problems([entry('copper-kettle-hour.json', track({ audio: undefined }))])).toContain('audio.url must end with');
  });

  it('fails tags that are not an array', () => {
    expect(problems([entry('copper-kettle-hour.json', track({ tags: 'kettle' }))])).toContain('tags must be an array');
  });

  it('reports every problem and the file count', () => {
    const result = auditNames([
      entry('one.json', track({ id: '' })),
      entry('two.json', track({ id: 'pm-0002', slug: 'two', title: 'Two', tags: 'nope' })),
    ]);
    expect(result.files).toBe(2);
    expect(result.problems.length).toBeGreaterThanOrEqual(2);
    expect(result.problems.join('\n')).toContain('one.json: id is missing');
    expect(result.problems.join('\n')).toContain('two.json: tags must be an array');
  });
});
