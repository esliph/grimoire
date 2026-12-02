import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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

  describe('with files written to a temporary directory', () => {
    let root: string;

    beforeEach(() => {
      root = mkdtempSync(join(tmpdir(), 'grimoire-corpus-'));
    });

    afterEach(() => {
      rmSync(root, { recursive: true, force: true });
    });

    const write = (path: string, content: string): void => {
      mkdirSync(dirname(join(root, path)), { recursive: true });
      writeFileSync(join(root, path), content);
    };

    it('names the file when its header block does not parse', async () => {
      write('broken.md', '---\ntitle: [unclosed\n---\n# Broken\n');

      const error = await loadCorpus(root).catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toContain('broken.md');
      expect((error as Error).cause).toBeDefined();
    });

    it('names both paths and the identity field when two files resolve to the same identity', async () => {
      write('billing/README.md', '# Billing\n');
      write('support/README.md', '# Support\n');

      const error = await loadCorpus(root).catch((caught: unknown) => caught);

      expect((error as Error).message).toMatch(/billing.README.md/);
      expect((error as Error).message).toMatch(/support.README.md/);
      expect((error as Error).message).toContain('identity:');
    });

    it('accepts two files with the same name once one declares its own identity', async () => {
      write('billing/README.md', '# Billing\n');
      write('support/README.md', '---\nidentity: support-readme\n---\n# Support\n');

      const identities = (await loadCorpus(root)).map((document) => document.identity).sort();

      expect(identities).toEqual(['README', 'support-readme']);
    });
  });
});
