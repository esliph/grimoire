import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { buildGlossary, glossaryAsText } from '../../../bench/src/glossary.js';
import { createRewriter, glossaryTokenCost, REWRITE_MODEL, termsFromResponse } from '../../../bench/src/rewrite.js';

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

describe('rewriter used entries', () => {
  async function digestAfterRun(cachePath: string, answer = 'invoice cancellation'): Promise<string> {
    const rewriter = createRewriter({ cachePath, callModel: async () => answer });
    await rewriter.rewrite(question, glossary, 0);

    return rewriter.usedEntriesDigest();
  }

  it('ignores stale cache entries in the digest', async () => {
    const clean = await digestAfterRun(tempPath());
    const stalePath = tempPath();
    writeFileSync(stalePath, JSON.stringify({ 'old-model|with-glossary|p999|run=0|abc': 'stale terms' }), 'utf8');

    const withStale = await digestAfterRun(stalePath);

    expect(withStale).toBe(clean);
  });

  it('covers entries served from the cache as well as written', async () => {
    const cachePath = tempPath();
    const written = await digestAfterRun(cachePath);
    const rewriter = createRewriter({ cachePath, callModel: vi.fn() });
    await rewriter.rewrite(question, glossary, 0);

    expect(rewriter.usedEntriesDigest()).toBe(written);
  });

  it('changes when a used entry changes', async () => {
    const [before, after] = [await digestAfterRun(tempPath(), 'old terms'), await digestAfterRun(tempPath(), 'new terms')];

    expect(before).not.toBe(after);
  });
});

describe('glossaryTokenCost', () => {
  it('reports the difference to the same message with an empty glossary', async () => {
    const countWords = vi.fn(async (text: string) => 10 + text.split(/\s+/).length);
    const empty = buildGlossary([], '');

    const cost = await glossaryTokenCost(countWords, glossary);

    const withGlossary = await countWords(glossaryAsText(glossary));
    const withoutGlossary = await countWords(glossaryAsText(empty));
    expect(cost).toBe(withGlossary - withoutGlossary);
    expect(cost).toBeGreaterThan(0);
  });
});

describe('termsFromResponse', () => {
  it('joins the parsed terms into one query', () => {
    const response = { stop_reason: 'end_turn', parsed_output: { terms: ['cancelamento', 'nota'] } };

    expect(termsFromResponse(response)).toBe('cancelamento nota');
  });

  it('names the token budget when the response was cut off by max_tokens', () => {
    const response = { stop_reason: 'max_tokens', parsed_output: null };

    expect(() => termsFromResponse(response)).toThrow(/max_tokens/);
  });

  it('names the refusal category', () => {
    const response = { stop_reason: 'refusal', stop_details: { category: 'cyber' }, parsed_output: null };

    expect(() => termsFromResponse(response)).toThrow(/refused.*cyber/);
  });

  it('fails when the response carries no parsed output', () => {
    const response = { stop_reason: 'end_turn', parsed_output: null };

    expect(() => termsFromResponse(response)).toThrow(/could not be parsed/);
  });
});
