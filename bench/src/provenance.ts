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
