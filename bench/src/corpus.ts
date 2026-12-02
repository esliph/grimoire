import { readdir, readFile, stat } from 'node:fs/promises';
import { basename, extname, join, relative } from 'node:path';
import matter from 'gray-matter';

export type BenchDocument = {
  identity: string;
  path: string;
  title: string;
  summary: string;
  type: string | null;
  tags: readonly string[];
  entities: readonly string[];
  audience: readonly string[];
  body: string;
};

function asList(value: unknown): readonly string[] {
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === 'string' && value.trim() !== '') return [value.trim()];
  return [];
}

function firstHeading(body: string): string | null {
  const match = /^#\s+(.+)$/m.exec(body);
  return match?.[1]?.trim() ?? null;
}

async function listMarkdown(root: string): Promise<string[]> {
  const paths: string[] = [];

  async function walk(dir: string): Promise<void> {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(path);
      } else if (extname(entry.name) === '.md') {
        paths.push(path);
      }
    }
  }

  await walk(root);
  return paths.sort();
}

// Tolerant on purpose: the bench corpus is real documentation, which may not
// follow the canonical schema.
export async function loadCorpus(root: string): Promise<BenchDocument[]> {
  try {
    await stat(root);
  } catch {
    throw new Error(`corpus directory not found: ${root}`);
  }

  const paths = await listMarkdown(root);
  const documents: BenchDocument[] = [];

  for (const path of paths) {
    const raw = await readFile(path, 'utf8');
    const { data, content } = matter(raw);

    const baseName = basename(path, '.md');
    const identity =
      typeof data.identity === 'string' && data.identity.trim() !== ''
        ? data.identity.trim()
        : baseName;

    const title =
      typeof data.title === 'string' && data.title.trim() !== ''
        ? data.title.trim()
        : (firstHeading(content) ?? baseName);

    documents.push({
      identity,
      path: relative(root, path),
      title,
      summary: typeof data.summary === 'string' ? data.summary.trim() : '',
      type: typeof data.type === 'string' && data.type.trim() !== '' ? data.type.trim() : null,
      tags: asList(data.tags),
      entities: asList(data.entities),
      audience: asList(data.audience),
      body: content.trim(),
    });
  }

  const seen = new Set<string>();
  for (const document of documents) {
    if (seen.has(document.identity)) {
      throw new Error(
        `duplicate identity in the corpus: "${document.identity}" (${document.path}). ` +
          'The correct-document set of each question cites identities; they must be unique.',
      );
    }

    seen.add(document.identity);
  }

  return documents;
}
