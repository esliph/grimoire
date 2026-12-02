import { describe, expect, it } from 'vitest';
import { loadCorpus } from '../../../bench/src/corpus.js';

const FIXTURES = 'tests/fixtures/bench-corpus';

describe('loadCorpus', () => {
  it('reads metadata from the header block when there is one', async () => {
    const docs = await loadCorpus(FIXTURES);
    const invoice = docs.find((d) => d.identity === 'emissao-de-nota');

    expect(invoice).toMatchObject({
      title: 'Emissão de nota fiscal de serviço',
      summary: 'Como emitir uma nota fiscal de serviço',
      type: 'guide',
      tags: ['nota-fiscal'],
      entities: ['NotaFiscal', 'Prestador'],
      audience: ['atendimento'],
    });
  });

  it('derives identity from the path and title from the first heading when there is no block', async () => {
    const docs = await loadCorpus(FIXTURES);
    const cancellation = docs.find((d) => d.identity === 'sem-frontmatter');

    expect(cancellation?.title).toBe('Cancelamento de nota fiscal');
    expect(cancellation?.type).toBeNull();
    expect(cancellation?.tags).toEqual([]);
  });

  it('keeps the body without the header block', async () => {
    const docs = await loadCorpus(FIXTURES);
    const invoice = docs.find((d) => d.identity === 'emissao-de-nota');

    expect(invoice?.body).not.toContain('identity:');
    expect(invoice?.body).toContain('acesse o menu de notas');
  });

  it('finds the two documents in the fixture directory', async () => {
    expect(await loadCorpus(FIXTURES)).toHaveLength(2);
  });

  it('throws naming the directory when it does not exist', async () => {
    await expect(loadCorpus('tests/fixtures/nonexistent-corpus')).rejects.toThrow(/nonexistent-corpus/);
  });
});
