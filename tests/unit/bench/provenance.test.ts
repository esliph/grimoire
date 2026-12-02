import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadCorpus } from '../../../bench/src/corpus.js';
import { benchCommit, corpusManifestDigest, entriesDigest } from '../../../bench/src/provenance.js';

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

describe('entriesDigest', () => {
  it('does not depend on the order of the entries', () => {
    expect(entriesDigest({ a: '1', b: '2' })).toBe(entriesDigest({ b: '2', a: '1' }));
  });

  it('changes when a value changes', () => {
    expect(entriesDigest({ a: '1' })).not.toBe(entriesDigest({ a: '2' }));
  });
});

describe('benchCommit', () => {
  const clean = { GRIMOIRE_BENCH_COMMIT: '0f3321e', GRIMOIRE_BENCH_TREE_CLEAN: 'yes' };

  it('returns a commit of a clean tree', () => {
    expect(benchCommit(clean)).toBe('0f3321e');
  });

  it.each(['', 'HEAD', '0f3321', 'ABCDEF1', `${'a'.repeat(41)}`])('rejects the commit %j', (commit) => {
    expect(() => benchCommit({ ...clean, GRIMOIRE_BENCH_COMMIT: commit })).toThrow(/git rev-parse HEAD/);
  });

  it('accepts a 40-character hash', () => {
    const hash = 'a'.repeat(40);

    expect(benchCommit({ ...clean, GRIMOIRE_BENCH_COMMIT: hash })).toBe(hash);
  });

  it('rejects a missing commit', () => {
    expect(() => benchCommit({ GRIMOIRE_BENCH_TREE_CLEAN: 'yes' })).toThrow(/GRIMOIRE_BENCH_COMMIT/);
  });

  it.each([undefined, 'no', 'true'])('rejects a tree not confirmed clean (%j)', (flag) => {
    expect(() => benchCommit({ ...clean, GRIMOIRE_BENCH_TREE_CLEAN: flag })).toThrow(/git status --porcelain/);
  });
});
