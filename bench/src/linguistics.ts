import natural from 'natural';

// The linguistic variable is the bundle {stem, stripDiacritics, stopWords, synonyms} (FR-0010);
// its parts are not measured separately.
export type Linguistics = {
  stem: boolean;
  stripDiacritics: boolean;
  synonyms: ReadonlyMap<string, readonly string[]>;
  stopWords: ReadonlySet<string>;
};

// Initial list, not measured; calibrate in Slice 1, on a question set other than this measurement's.
// The bundle switches it on and off, its content is never varied.
const PT_STOP_WORDS = new Set([
  'a', 'ao', 'aos', 'as', 'com', 'como', 'da', 'das', 'de', 'do', 'dos', 'e', 'em', 'faco',
  'faço', 'para', 'pra', 'no', 'na', 'nos', 'nas', 'o', 'os', 'por', 'que', 'se', 'um', 'uma',
]);

export const LINGUISTICS_ON: Linguistics = {
  stem: true,
  stripDiacritics: true,
  // Empty: there is no dictionary source yet (OD-0002).
  synonyms: new Map(),
  stopWords: PT_STOP_WORDS,
};

export const LINGUISTICS_OFF: Linguistics = {
  stem: false,
  stripDiacritics: false,
  synonyms: new Map(),
  stopWords: new Set(),
};

export function normalize(text: string, config: Linguistics): string {
  const lowered = text.toLowerCase();
  if (!config.stripDiacritics) return lowered;
  return lowered.normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

// Despite its name, `natural`'s PorterStemmerPt implements the Portuguese Snowball algorithm.
export function stemText(text: string): string {
  return text
    .split(/\s+/)
    .filter((word) => word !== '')
    .map((word) => natural.PorterStemmerPt.stem(word))
    .join(' ');
}

function terms(query: string, config: Linguistics): string[] {
  return normalize(query, config)
    .split(/[^\p{L}\p{N}-]+/u)
    .filter((term) => term.length > 1 && !config.stopWords.has(term));
}

const literal = (term: string): string => `"${term.replaceAll('"', '""')}"`;

// Synonyms expand here, at query time: in the index they would inflate the
// artifact and force a rebuild to tune them (FR-0022).
export function expandQuery(query: string, config: Linguistics): string {
  const base = terms(query, config);
  if (base.length === 0) return '';

  const alternatives = new Set<string>();
  for (const term of base) {
    alternatives.add(literal(term));

    if (config.stem) {
      const stemmed = natural.PorterStemmerPt.stem(term);
      if (stemmed !== term && stemmed.length > 1) alternatives.add(`${literal(stemmed)}*`);
    }

    // The bundle switches as a unit (FR-0010), so `stem` stands for "layer on": a dictionary on a layer that is off expands nothing.
    if (config.stem) {
      for (const synonym of config.synonyms.get(term) ?? []) {
        alternatives.add(literal(normalize(synonym, config)));
      }
    }
  }

  return [...alternatives].join(' OR ');
}
