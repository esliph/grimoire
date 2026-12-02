import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadCorpus } from '../../../bench/src/corpus.js';
import { corpusManifestDigest } from '../../../bench/src/provenance.js';

async function digestOf(body: string): Promise<string> {
  const root = mkdtempSync(join(tmpdir(), 'grimoire-manifest-'));
  writeFileSync(join(root, 'emissao-de-nota.md'), `# Emissão de nota\n\n${body}\n`, 'utf8');

  return corpusManifestDigest(root, await loadCorpus(root));
}

describe('corpusManifestDigest', () => {
  it('does not depend on the directory the corpus sits in', async () => {
    const [first, second] = await Promise.all([digestOf('Acesse o menu de notas.'), digestOf('Acesse o menu de notas.')]);

    expect(first).toBe(second);
  });

  it('changes when the content of one document changes', async () => {
    const [before, after] = await Promise.all([digestOf('Acesse o menu de notas.'), digestOf('Acesse o menu fiscal.')]);

    expect(before).not.toBe(after);
  });
});
