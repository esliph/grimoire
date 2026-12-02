import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod/v4';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { glossaryAsText, type Glossary } from './glossary.js';
import { entriesDigest, sha256 } from './provenance.js';
import type { ReferenceQuestion } from './questions.js';

// One model for the four configurations: a different model per arm would be a
// third factor in the FR-0010 crossing.
export const REWRITE_MODEL = 'claude-opus-5';

// The model thinks by default and thinking counts against this budget, while the
// answer itself is a short list of terms. Chosen, not measured: calibrate in the
// first real run from how many calls end in max_tokens.
const MAX_TOKENS = 16_000;

const RewriteSchema = z.object({
  terms: z.array(z.string()).min(1).describe('Search terms in the corpus vocabulary'),
});

export type CallModel = (prompt: string) => Promise<string>;

export type CountTokens = (text: string) => Promise<number>;

export type Rewriter = {
  rewrite(question: ReferenceQuestion, glossary: Glossary | null, run: number): Promise<string>;
  usedEntriesDigest(): string;
};

function buildPrompt(question: ReferenceQuestion, glossary: Glossary | null): string {
  const parts = [
    'You are given a user question about a product and must produce the search',
    'terms that would best retrieve it from a documentation base by lexical',
    'search. The corpus is written in Brazilian Portuguese, so answer with',
    'Portuguese terms. Answer with the terms only.',
    '',
  ];

  if (glossary !== null) {
    parts.push(
      'Real vocabulary of the corpus:',
      glossaryAsText(glossary),
      '',
      'Use the vocabulary above when choosing the terms.',
      '',
    );
  }

  parts.push(`Question: ${question.text}`);
  return parts.join('\n');
}

type RewriteResponse = {
  stop_reason: string | null;
  stop_details?: { category?: string | null } | null;
  parsed_output?: { terms: string[] } | null;
};

export function termsFromResponse(response: RewriteResponse): string {
  // A rewrite lost in silence would be a missing data point and bias the measurement downwards.
  if (response.stop_reason === 'refusal') {
    throw new Error(`the model refused the rewrite (category: ${response.stop_details?.category ?? 'unknown'})`);
  }

  if (response.stop_reason === 'max_tokens') {
    throw new Error(
      `the rewrite was cut off by max_tokens (${MAX_TOKENS}); thinking counts against it, so raise the budget instead of rerunning`,
    );
  }

  const parsed = response.parsed_output;
  if (parsed === null || parsed === undefined) {
    throw new Error('the model response could not be parsed against the rewrite schema');
  }

  return parsed.terms.join(' ');
}

function defaultCall(): CallModel {
  const client = new Anthropic();

  return async (prompt) => {
    const response = await client.messages.parse({
      model: REWRITE_MODEL,
      max_tokens: MAX_TOKENS,
      messages: [{ role: 'user', content: prompt }],
      output_config: { format: zodOutputFormat(RewriteSchema) },
    });

    return termsFromResponse(response);
  };
}

export function createTokenCounter(): CountTokens {
  const client = new Anthropic();

  return async (text) => {
    const counted = await client.messages.countTokens({
      model: REWRITE_MODEL,
      messages: [{ role: 'user', content: text }],
    });

    return counted.input_tokens;
  };
}

export async function glossaryTokenCost(count: CountTokens, glossary: Glossary): Promise<number> {
  const withGlossary = await count(glossaryAsText(glossary));
  const wrapperOnly = await count('x');

  // The residual is about one token: the one-token message is subtracted along with the wrapper.
  return withGlossary - wrapperOnly;
}

export function createRewriter(options: {
  cachePath: string;
  callModel?: CallModel;
}): Rewriter {
  const call = options.callModel ?? defaultCall();

  const cache: Record<string, string> = existsSync(options.cachePath)
    ? (JSON.parse(readFileSync(options.cachePath, 'utf8')) as Record<string, string>)
    : {};
  const used: Record<string, string> = {};

  const persist = (): void => {
    mkdirSync(dirname(options.cachePath), { recursive: true });
    writeFileSync(options.cachePath, JSON.stringify(cache, null, 2), 'utf8');
  };

  return {
    async rewrite(question, glossary, run) {
      const prompt = buildPrompt(question, glossary);
      const arm = glossary === null ? 'without-glossary' : 'with-glossary';
      // No linguistic configuration in the key: both linguistic variants reuse
      // this rewrite, which is what isolates the two FR-0010 variables.
      const key = `${REWRITE_MODEL}|${arm}|${question.id}|run=${run}|${sha256(prompt)}`;

      const cached = cache[key];
      if (cached !== undefined) {
        used[key] = cached;
        return cached;
      }

      const rewritten = await call(prompt);
      cache[key] = rewritten;
      used[key] = rewritten;
      persist();

      return rewritten;
    },

    usedEntriesDigest: () => entriesDigest(used),
  };
}
