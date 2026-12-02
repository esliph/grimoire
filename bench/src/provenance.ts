import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { BenchDocument } from './corpus.js';

export function sha256(content: string | Uint8Array): string {
  return createHash('sha256').update(content).digest('hex');
}

export async function fileDigest(path: string): Promise<string> {
  return sha256(await readFile(path));
}

export async function corpusManifestDigest(
  root: string,
  documents: readonly BenchDocument[],
): Promise<string> {
  const lines: string[] = [];
  for (const document of documents) {
    lines.push(`${document.identity} ${await fileDigest(join(root, document.path))}`);
  }

  return sha256(lines.sort().join('\n'));
}

export function entriesDigest(entries: Readonly<Record<string, string>>): string {
  return sha256(JSON.stringify(Object.entries(entries).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))));
}

export function benchCommit(env: Readonly<Record<string, string | undefined>>): string {
  const commit = env.GRIMOIRE_BENCH_COMMIT;
  if (commit === undefined || !/^[0-9a-f]{7,40}$/.test(commit)) {
    throw new Error('GRIMOIRE_BENCH_COMMIT must be a commit hash (7 to 40 lowercase hex digits); take it on the host with `git rev-parse HEAD`');
  }

  if (env.GRIMOIRE_BENCH_TREE_CLEAN !== 'yes') {
    throw new Error('GRIMOIRE_BENCH_TREE_CLEAN must be `yes`; set it on the host only after `git status --porcelain` prints nothing');
  }

  return commit;
}
