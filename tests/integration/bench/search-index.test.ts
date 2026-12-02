import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadCorpus, type BenchDocument } from '../../../bench/src/corpus.js';
import { buildIndex, QueryRejected, type BenchIndex } from '../../../bench/src/search-index.js';
import { LINGUISTICS_OFF, LINGUISTICS_ON } from '../../../bench/src/linguistics.js';

function rejectionOf(search: () => unknown): QueryRejected {
  try {
    search();
  } catch (error) {
    if (error instanceof QueryRejected) return error;
    throw error;
  }

  throw new Error('the search was not rejected');
}

describe('bench FTS5 index', () => {
  let corpus: BenchDocument[];
  let withLinguistics: BenchIndex;
  let withoutLinguistics: BenchIndex;
  let withSynonyms: BenchIndex;

  beforeAll(async () => {
    corpus = await loadCorpus('tests/fixtures/bench-corpus');
    withLinguistics = buildIndex(corpus, LINGUISTICS_ON);
    withoutLinguistics = buildIndex(corpus, LINGUISTICS_OFF);
    withSynonyms = buildIndex(corpus, {
      ...LINGUISTICS_ON,
      synonyms: new Map([
        ['comprovante', ['nota']],
        ['nota', ['nfse']],
      ]),
    });
  });

  afterAll(() => {
    withLinguistics.close();
    withoutLinguistics.close();
    withSynonyms.close();
  });

  it('finds a document by an exact term of the title', () => {
    const results = withLinguistics.search('emissão de nota fiscal', 5);

    expect(results[0]?.identity).toBe('emissao-de-nota');
  });

  it('returns a score, and the order is descending in relevance', () => {
    const results = withLinguistics.search('nota fiscal', 5);

    expect(results.length).toBeGreaterThan(0);
    for (let i = 1; i < results.length; i += 1) {
      expect(results[i - 1]!.score).toBeGreaterThanOrEqual(results[i]!.score);
    }
  });

  it('respects the result limit', () => {
    expect(withLinguistics.search('nota', 1)).toHaveLength(1);
  });

  it('with the layer on, an unaccented spelling finds the accented document', () => {
    expect(withLinguistics.search('emissao', 5).map((r) => r.identity)).toContain('emissao-de-nota');
  });

  it('with the layer off, an unaccented spelling does not find the accented document', () => {
    expect(withoutLinguistics.search('emissao', 5).map((r) => r.identity)).not.toContain('emissao-de-nota');
  });

  it('with the layer on, a morphological variation finds the document', () => {
    expect(withLinguistics.search('cancelamos', 5).map((r) => r.identity)).toContain('sem-frontmatter');
  });

  it('with the layer off, the same morphological variation finds nothing', () => {
    expect(withoutLinguistics.search('cancelamos', 5)).toEqual([]);
  });

  it('with the layer on, a query that reduces to stop words is rejected with its reason', () => {
    const search = () => withLinguistics.search('de a o', 5);

    expect(search).toThrow(QueryRejected);
    expect(search).toThrow('empty after stop words');
    expect(rejectionOf(search).kind).toBe('empty-expression');
  });

  it('with the layer on, a query of one-character terms is rejected without blaming stop words', () => {
    const rejection = rejectionOf(() => withLinguistics.search('x', 5));

    expect(rejection.kind).toBe('empty-expression');
    expect(rejection.message).toBe('empty expression');
  });

  it('with the layer off, a query with no term of two characters is rejected as an empty expression', () => {
    const rejection = rejectionOf(() => withoutLinguistics.search('a', 5));

    expect(rejection.kind).toBe('empty-expression');
    expect(rejection.message).toBe('empty expression');
  });

  it('a dictionary entry expands the query at search time (FR-0022)', () => {
    expect(withSynonyms.search('comprovante', 5).map((r) => r.identity)).toContain('emissao-de-nota');
  });

  it('without the dictionary entry, the same query finds nothing', () => {
    expect(withLinguistics.search('comprovante', 5)).toEqual([]);
  });

  it('the index does not contain the synonym terms (FR-0022)', () => {
    expect(withSynonyms.search('nfse', 5)).toEqual([]);
  });
});
