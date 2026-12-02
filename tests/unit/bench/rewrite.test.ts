import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { buildGlossary } from '../../../bench/src/glossary.js';
import { createRewriter, REWRITE_MODEL } from '../../../bench/src/rewrite.js';

const glossary = buildGlossary([], 'Issuing invoices');
const question = { id: 'p001', text: 'how do I cancel a wrong invoice', correctDocuments: ['a'] };

function tempPath(): string {
  return join(mkdtempSync(join(tmpdir(), 'grimoire-rewrite-')), 'rewrites.json');
}

function cachedKeys(cachePath: string): string[] {
  return Object.keys(JSON.parse(readFileSync(cachePath, 'utf8')) as Record<string, string>).sort();
}

describe('rewriter', () => {
  it('returns a cached rewrite without calling the model again', async () => {
    const cachePath = tempPath();
    await createRewriter({ cachePath, callModel: async () => 'invoice cancellation' }).rewrite(question, glossary, 0);
    const call = vi.fn();
    const rewriter = createRewriter({ cachePath, callModel: call });

    const rewritten = await rewriter.rewrite(question, glossary, 0);

    expect(rewritten).toBe('invoice cancellation');
    expect(call).not.toHaveBeenCalled();
  });

  it('uses distinct cache keys for the two glossary configurations', async () => {
    const cachePath = tempPath();
    const rewriter = createRewriter({ cachePath, callModel: async () => 'rewritten terms' });
    await rewriter.rewrite(question, glossary, 0);

    await rewriter.rewrite(question, null, 0);

    expect(cachedKeys(cachePath)).toEqual([
      expect.stringMatching(new RegExp(`^${REWRITE_MODEL}\\|with-glossary\\|p001\\|run=0\\|[0-9a-f]{64}$`)),
      expect.stringMatching(new RegExp(`^${REWRITE_MODEL}\\|without-glossary\\|p001\\|run=0\\|[0-9a-f]{64}$`)),
    ]);
  });

  it('keeps one rewrite per repetition', async () => {
    const call = vi.fn<(prompt: string) => Promise<string>>(async () => 'rewritten terms');
    const rewriter = createRewriter({ cachePath: tempPath(), callModel: call });
    await rewriter.rewrite(question, glossary, 0);

    await rewriter.rewrite(question, glossary, 1);

    expect(call).toHaveBeenCalledTimes(2);
  });

  it('misses the cache when the question text changes', async () => {
    const cachePath = tempPath();
    await createRewriter({ cachePath, callModel: async () => 'old terms' }).rewrite(question, glossary, 0);
    const call = vi.fn<(prompt: string) => Promise<string>>(async () => 'new terms');
    const rewriter = createRewriter({ cachePath, callModel: call });

    const rewritten = await rewriter.rewrite({ ...question, text: 'how do I cancel an invoice' }, glossary, 0);

    expect(rewritten).toBe('new terms');
    expect(call).toHaveBeenCalledTimes(1);
  });

  it('includes the glossary in the prompt when it is present', async () => {
    const call = vi.fn<(prompt: string) => Promise<string>>(async () => 'x');
    const rewriter = createRewriter({ cachePath: tempPath(), callModel: call });

    await rewriter.rewrite(question, glossary, 0);

    expect(call.mock.calls[0]?.[0]).toContain('Issuing invoices');
  });

  it('does not include a glossary in the prompt when it is absent', async () => {
    const call = vi.fn<(prompt: string) => Promise<string>>(async () => 'x');
    const rewriter = createRewriter({ cachePath: tempPath(), callModel: call });

    await rewriter.rewrite(question, null, 0);

    expect(call.mock.calls[0]?.[0]).not.toContain('Domain:');
  });

  it('propagates the model failure instead of returning an empty rewrite', async () => {
    const call = vi.fn(async () => { throw new Error('model refusal'); });
    const rewriter = createRewriter({ cachePath: tempPath(), callModel: call });

    await expect(rewriter.rewrite(question, glossary, 0)).rejects.toThrow(/model refusal/);
  });
});
