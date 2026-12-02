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

function parseFile(path: string, raw: string): { data: Record<string, unknown>; content: string } {
  try {
    return matter(raw);
  } catch (error) {
    throw new Error(`could not parse the header block of ${path}`, { cause: error });
  }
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
    const { data, content } = parseFile(path, raw);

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

  const seen = new Map<string, string>();
  for (const document of documents) {
    const first = seen.get(document.identity);
    if (first !== undefined) {
      throw new Error(
        `duplicate identity in the corpus: "${document.identity}" (${first} and ${document.path}). ` +
          'Judgments cite identities, so they must be unique: set identity: in the header block of one of the two files.',
      );
    }

    seen.set(document.identity, document.path);
  }

  return documents;
}
