import { describe, expect, it } from 'vitest';
import type { BenchDocument } from '../../../bench/src/corpus.js';
import { buildGlossary, glossaryAsText } from '../../../bench/src/glossary.js';

const doc = (partial: Partial<BenchDocument> & { identity: string }): BenchDocument => ({
  path: `${partial.identity}.md`,
  title: `Title of ${partial.identity}`,
  summary: '',
  type: null,
  tags: [],
  entities: [],
  audience: [],
  body: '',
  ...partial,
});

const corpus = [
  doc({ identity: 'doc-alpha-001', type: 'guide', tags: ['invoice', 'issuing'], entities: ['Invoice'], audience: ['support'] }),
  doc({ identity: 'doc-beta-002', type: 'guide', tags: ['invoice'], entities: ['Invoice', 'ServiceProvider'], audience: ['support'] }),
  doc({ identity: 'doc-gamma-003', type: 'faq', tags: ['cancellation'], entities: [], audience: ['public'] }),
];

describe('buildGlossary', () => {
  it('counts the available types', () => {
    const glossary = buildGlossary(corpus, 'Issuing service invoices');

    expect(glossary.types).toEqual([
      { name: 'guide', count: 2 },
      { name: 'faq', count: 1 },
    ]);
  });

  it('counts the real tag vocabulary, in descending order', () => {
    const glossary = buildGlossary(corpus, 'x');

    expect(glossary.tags[0]).toEqual({ name: 'invoice', count: 2 });
    expect(glossary.tags.map((t) => t.name)).toContain('cancellation');
  });

  it('lists entities and audiences without repetition', () => {
    const glossary = buildGlossary(corpus, 'x');

    expect(glossary.entities).toEqual(['Invoice', 'ServiceProvider']);
    expect(glossary.audiences).toEqual(['public', 'support']);
  });

  it('lists no document at all — it is taxonomy, not an index (FR-0021)', () => {
    const text = glossaryAsText(buildGlossary(corpus, 'x'));

    for (const document of corpus) {
      expect(text).not.toContain(document.identity);
      expect(text).not.toContain(document.title);
    }
  });
});
