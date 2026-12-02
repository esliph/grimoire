import type { BenchDocument } from './corpus.js';

export type Count = { name: string; count: number };

export type Glossary = {
  domainDescription: string;
  types: readonly Count[];
  tags: readonly Count[];
  entities: readonly string[];
  audiences: readonly string[];
  languages: readonly string[];
};

function countBy(values: readonly string[]): Count[] {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);

  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'pt-BR'));
}

const unique = (values: readonly string[]): string[] =>
  [...new Set(values)].sort((a, b) => a.localeCompare(b, 'pt-BR'));

export function buildGlossary(
  documents: readonly BenchDocument[],
  domainDescription: string,
): Glossary {
  return {
    domainDescription,
    types: countBy(documents.flatMap((d) => (d.type === null ? [] : [d.type]))),
    tags: countBy(documents.flatMap((d) => [...d.tags])),
    entities: unique(documents.flatMap((d) => [...d.entities])),
    audiences: unique(documents.flatMap((d) => [...d.audience])),
    languages: ['pt-BR'],
  };
}

const countLine = (items: readonly Count[]): string =>
  items.map((item) => `${item.name} (${item.count})`).join(', ');

export function glossaryAsText(glossary: Glossary): string {
  return [
    `Domain: ${glossary.domainDescription}`,
    `Document types: ${countLine(glossary.types)}`,
    `Tags in use: ${countLine(glossary.tags)}`,
    `Domain entities: ${glossary.entities.join(', ')}`,
    `Audiences: ${glossary.audiences.join(', ')}`,
    `Languages: ${glossary.languages.join(', ')}`,
  ].join('\n');
}
