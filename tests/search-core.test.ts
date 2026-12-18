import { describe, expect, it } from 'vitest';
import { SEARCH_CAP, clock, expandMoodQuery, normalize, rank, type SearchDoc } from '../portal/src/scripts/search-core.ts';
import { runtimePayload } from '../shared/i18n/runtime.ts';
import type { LocaleCode } from '../shared/i18n/locales.ts';

/** A document shaped exactly as /search.json ships it: the haystack is built with
 *  the same normaliser the browser applies to the query. */
function doc(partial: Partial<SearchDoc> & { slug: string; title: string }): SearchDoc {
  const mood = partial.mood ?? 'chill';
  const tags = partial.tags ?? [];
  return {
    mood,
    tags,
    durationSec: partial.durationSec ?? 120,
    aiLabel: partial.aiLabel ?? true,
    haystack: normalize([partial.title, ...tags, mood].join(' ')),
    ...partial,
  };
}

const docs = [
  doc({ slug: 'a', title: 'Chill Morning', tags: ['lofi'] }),
  doc({ slug: 'b', title: 'Morning Chill', tags: ['harp'] }),
  doc({ slug: 'c', title: 'Paper Lanterns', tags: ['chill'] }),
  doc({ slug: 'd', title: 'Slow Current', mood: 'chill' }),
  doc({ slug: 'e', title: 'Café Noir', mood: 'focus', tags: ['jazz'] }),
  doc({ slug: 'f', title: 'Rain on the Coromandel', mood: 'happy', tags: ['lofi', 'rain'] }),
  doc({ slug: 'g', title: 'Night Bus', mood: 'sleep' }),
];

const slugs = (query: string): string[] => rank(docs, query).map((hit) => hit.doc.slug);

describe('normalize', () => {
  it('lowercases, strips diacritics and collapses whitespace', () => {
    expect(normalize('  Café   NOIR ')).toBe('cafe noir');
    expect(normalize('RAIN ON THE COROMANDEL')).toBe('rain on the coromandel');
    // NFKD has no decomposition for sharp s, so ß survives: the normaliser folds
    // case and accents, and does not pretend to transliterate.
    expect(normalize('Übermäßig')).toBe('ubermaßig');
    expect(normalize('')).toBe('');
  });
});

describe('rank', () => {
  it('orders title prefix > title substring > tag > mood', () => {
    // 'a' starts with the query, 'b' contains it, 'c' has it as a tag, 'd' only
    // in its mood.
    expect(slugs('chill')).toEqual(['a', 'b', 'c', 'd']);
  });

  it('scores each tier exactly, in an order alphabetical would not produce', () => {
    // The fixture above cannot prove the tier order: its slugs happen to run
    // alphabetically in tier order, so collapsing two tiers would still pass.
    // Here the alphabetical order is the reverse of the tier order, and the
    // scores are asserted, not just the sequence.
    const tiers = [
      doc({ slug: 'z-rainfall', title: 'Rainfall' }),
      doc({ slug: 'a-afternoon', title: 'Afternoon Rain' }),
      doc({ slug: 'm-dust', title: 'Dust' , tags: ['rain'] }),
      doc({ slug: 'b-hush', title: 'Hush', mood: 'rain' }),
    ];
    const hits = rank(tiers, 'rain');
    expect(hits.map((hit) => hit.doc.slug)).toEqual(['z-rainfall', 'a-afternoon', 'm-dust', 'b-hush']);
    expect(hits.map((hit) => hit.score)).toEqual([4, 3, 2, 1]);
  });

  it('prefers a field holding the whole query over the same words apart', () => {
    // `Math.max(phrase, summed)` could never pick the phrase (a phrase hit
    // implies every term hits that field), so this order used to fall to the
    // alphabetical tie-break and `On Rain` came first.
    const phrase = [doc({ slug: 'a-on-rain', title: 'On Rain' }), doc({ slug: 'z-rain-on', title: 'Rain on the Coromandel' })];
    expect(rank(phrase, 'rain on').map((hit) => hit.doc.slug)).toEqual(['z-rain-on', 'a-on-rain']);
    expect(rank(phrase, 'rain on')[0]?.score).toBeGreaterThan(rank(phrase, 'rain on')[1]?.score ?? 0);
  });

  it('says which field matched, so a row can explain itself', () => {
    const byTitle = rank(docs, 'chill')[0];
    expect(byTitle?.doc.slug).toBe('a');
    expect(byTitle?.via).toEqual({ field: 'title', value: 'Chill Morning' });

    // Paper Lanterns carries 'chill' only as a tag, and the row shows no tags:
    // without `via` the result is unexplained.
    const byTag = rank(docs, 'chill').find((hit) => hit.doc.slug === 'c');
    expect(byTag?.via).toEqual({ field: 'tag', value: 'chill' });

    const byMood = rank(docs, 'chill').find((hit) => hit.doc.slug === 'd');
    expect(byMood?.via).toEqual({ field: 'mood', value: 'chill' });
  });

  it('never reports a `via` field the document does not actually match on', () => {
    for (const query of ['chill', 'lofi', 'sleep', 'rain', 'morning', 'cafe']) {
      for (const hit of rank(docs, query)) {
        const value = normalize(hit.via.value);
        const terms = normalize(query).split(' ');
        const fieldText =
          hit.via.field === 'title'
            ? normalize(hit.doc.title)
            : hit.via.field === 'tag'
              ? normalize(hit.doc.tags.join(' '))
              : normalize(hit.doc.mood);
        expect(fieldText, `${query} -> ${hit.doc.slug} via ${hit.via.field}`).toContain(terms[0] ?? '');
        expect(value.length).toBeGreaterThan(0);
      }
    }
  });

  it('treats a cap of 0 or less as "no cap"', () => {
    const many = Array.from({ length: 40 }, (_, index) => doc({ slug: `s${index}`, title: `Same ${index}` }));
    expect(rank(many, 'same', 0)).toHaveLength(40);
    expect(rank(many, 'same', -1)).toHaveLength(40);
  });

  it('is case and diacritic insensitive', () => {
    expect(slugs('cafe')).toEqual(['e']);
    expect(slugs('CAFÉ')).toEqual(['e']);
    expect(slugs('café')).toEqual(['e']);
  });

  it('matches a mood name even when the word appears nowhere else', () => {
    expect(slugs('sleep')).toEqual(['g']);
    expect(slugs('FOCUS')).toEqual(['e']);
  });

  it('matches tags', () => {
    expect(slugs('lofi')).toEqual(['a', 'f']);
  });

  it('matches a multi-word query that is not a phrase', () => {
    expect(slugs('rain coromandel')).toEqual(['f']);
  });

  it('returns nothing for an empty or whitespace-only query', () => {
    expect(rank(docs, '')).toEqual([]);
    expect(rank(docs, '   ')).toEqual([]);
  });

  it('returns nothing when nothing matches', () => {
    expect(rank(docs, 'zzz')).toEqual([]);
    expect(rank(docs, 'chill zzz')).toEqual([]);
  });

  it('caps the list and keeps the best matches first', () => {
    const many = Array.from({ length: 40 }, (_, index) =>
      doc({ slug: `t${index}`, title: index === 39 ? 'Rainmaker' : `Track ${index}`, tags: index === 0 ? [] : ['rain'] }),
    );
    const hits = rank(many, 'rain');
    expect(hits).toHaveLength(SEARCH_CAP);
    // The title-prefix match outranks 39 tag matches and survives the cap.
    expect(hits[0]?.doc.slug).toBe('t39');
  });

  it('respects a smaller cap', () => {
    expect(rank(docs, 'chill', 2).map((hit) => hit.doc.slug)).toEqual(['a', 'b']);
  });

  it('is stable: the same query returns the same order every time', () => {
    const first = rank(docs, 'morning').map((hit) => hit.doc.slug);
    const second = rank([...docs].reverse(), 'morning').map((hit) => hit.doc.slug);
    expect(first).toEqual(second);
  });

  it('breaks ties on title, then slug, so equal scores are not random', () => {
    const ties = [
      doc({ slug: 'z', title: 'Same B' }),
      doc({ slug: 'y', title: 'Same A' }),
      doc({ slug: 'x', title: 'Same A' }),
    ];
    expect(rank(ties, 'same').map((hit) => hit.doc.slug)).toEqual(['x', 'y', 'z']);
  });
});

describe('expandMoodQuery', () => {
  it('maps localized mood labels to canonical ids without changing English', () => {
    const samples: Array<[LocaleCode, string, string]> = [
      ['es', 'relajante', 'chill'],
      ['es', 'concentración', 'focus'],
      ['fr', 'détente', 'chill'],
      ['pt', 'foco', 'focus'],
      ['ru', 'концентрация', 'focus'],
      ['zh-Hans', '专注', 'focus'],
      ['hi', 'आराम', 'chill'],
      ['bn', 'মনোযোগ', 'focus'],
      ['ar', 'استرخاء', 'chill'],
      ['ur', 'سکون', 'chill'],
    ];
    for (const [code, query, mood] of samples) {
      expect(expandMoodQuery(query, runtimePayload(code).moods), `${code} ${query}`).toBe(mood);
    }
    expect(expandMoodQuery('rain', runtimePayload('en').moods)).toBe('rain');
    expect(expandMoodQuery('CHILL', runtimePayload('en').moods)).toBe('chill');
    expect(expandMoodQuery('relajante lluvia', runtimePayload('es').moods)).toBe('chill lluvia');
  });

  it('lets a localized mood word find tracks whose haystack only has the id', () => {
    const es = runtimePayload('es').moods;
    expect(rank(docs, expandMoodQuery('relajante', es)).map((hit) => hit.doc.slug)).toContain('d');
  });
});

describe('clock', () => {
  it('formats m:ss and clamps junk', () => {
    expect(clock(0)).toBe('0:00');
    expect(clock(7)).toBe('0:07');
    expect(clock(65)).toBe('1:05');
    expect(clock(120)).toBe('2:00');
    expect(clock(-3)).toBe('0:00');
    expect(clock(Number.NaN)).toBe('0:00');
    expect(clock(Number.POSITIVE_INFINITY)).toBe('0:00');
  });
});
