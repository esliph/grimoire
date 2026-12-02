import Database from 'better-sqlite3';
import type { BenchDocument } from './corpus.js';
import { expandQuery, normalize, stemText, type Linguistics } from './linguistics.js';

export type SearchResult = { identity: string; score: number };

export type BenchIndex = {
  search(query: string, limit: number): SearchResult[];
  close(): void;
};

export type RejectionKind = 'fts5-syntax' | 'empty-expression';

export class QueryRejected extends Error {
  constructor(
    readonly kind: RejectionKind,
    message: string,
  ) {
    super(message);
  }
}

// Initial values, not measured; calibrate in Slice 1, on a question set other than this measurement's.
// Held fixed across the four configurations (FR-0010).
// One weight per declared column, in declaration order: FTS5 requires one even for the UNINDEXED `identity`.
const BM25_WEIGHTS = [0.0, 8.0, 4.0, 6.0, 6.0, 1.0, 0.6] as const;

export function buildIndex(
  documents: readonly BenchDocument[],
  config: Linguistics,
): BenchIndex {
  const db = new Database(':memory:');

  // remove_diacritics 2 is the index-side spelling normalization; the query
  // goes through the same normalization in `normalize`.
  const tokenizer = config.stripDiacritics
    ? 'unicode61 remove_diacritics 2'
    : 'unicode61 remove_diacritics 0';

  db.exec(`
    CREATE VIRTUAL TABLE docs USING fts5(
      identity UNINDEXED,
      title,
      summary,
      tags,
      entities,
      body,
      body_stemmed,
      tokenize = "${tokenizer}"
    );
  `);

  const insert = db.prepare(`
    INSERT INTO docs (identity, title, summary, tags, entities, body, body_stemmed)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const insertAll = db.transaction((listing: readonly BenchDocument[]) => {
    for (const document of listing) {
      const title = normalize(document.title, config);
      const body = normalize(document.body, config);

      insert.run(
        document.identity,
        title,
        normalize(document.summary, config),
        normalize(document.tags.join(' '), config),
        normalize(document.entities.join(' '), config),
        body,
        // A parallel column: stemming never replaces the original text, which exact terms still match.
        config.stem ? stemText(`${title} ${body}`) : '',
      );
    }
  });

  insertAll(documents);

  const query = db.prepare<[string, number], { identity: string; score: number }>(`
    SELECT identity, -bm25(docs, ${BM25_WEIGHTS.join(', ')}) AS score
    FROM docs
    WHERE docs MATCH ?
    ORDER BY score DESC
    LIMIT ?
  `);

  return {
    search(text, limit) {
      const expression = expandQuery(text, config);
      if (expression === '') {
        const keptByStopWords = expandQuery(text, { ...config, stopWords: new Set() }) !== '';

        throw new QueryRejected('empty-expression', keptByStopWords ? 'empty after stop words' : 'empty expression');
      }

      try {
        return query.all(expression, limit);
      } catch (error) {
        if (error instanceof Database.SqliteError && error.message.startsWith('fts5:')) {
          throw new QueryRejected('fts5-syntax', `${error.message} — expression: ${expression}`);
        }

        throw error;
      }
    },
    close() {
      db.close();
    },
  };
}
