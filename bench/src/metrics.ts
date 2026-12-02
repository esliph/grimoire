import type { SearchResult } from './search-index.js';
import type { ReferenceQuestion } from './questions.js';
import { mean } from './stats.js';

export const CUTOFFS = [5, 10] as const;
export type Cutoff = (typeof CUTOFFS)[number];

export type QuestionScore = {
  id: string;
  recall: Record<Cutoff, number>;
  precision: Record<Cutoff, number>;
};

export type QuestionMetric = QuestionScore & { retrieved: readonly string[] };

export type AggregateMetric = {
  recall: Record<Cutoff, number>;
  precision: Record<Cutoff, number>;
  /** Questions with recall@5 of zero. */
  failedQuestions: readonly string[];
};

export function measureQuestion(
  question: ReferenceQuestion,
  results: readonly SearchResult[],
): QuestionMetric {
  const correct = new Set(question.correctDocuments);
  const retrieved = results.map((result) => result.identity);

  const recall = {} as Record<Cutoff, number>;
  const precision = {} as Record<Cutoff, number>;
  for (const cutoff of CUTOFFS) {
    const inCutoff = new Set(retrieved.slice(0, cutoff));
    let hits = 0;
    for (const identity of inCutoff) {
      if (correct.has(identity)) hits += 1;
    }

    recall[cutoff] = correct.size === 0 ? 0 : hits / correct.size;
    precision[cutoff] = hits / cutoff;
  }

  return { id: question.id, recall, precision, retrieved };
}

export function meanAcrossRuns(runs: readonly (readonly QuestionScore[])[]): QuestionScore[] {
  const [first, ...others] = runs;
  if (first === undefined) throw new Error('at least one repetition is needed');

  for (const run of others) {
    const mismatch = run.find((score, index) => score.id !== first[index]?.id);
    if (mismatch !== undefined || run.length !== first.length) {
      throw new Error(`the repetitions do not list the same questions (first divergence: ${mismatch?.id ?? 'length'})`);
    }
  }

  return first.map((score, index) => {
    const recall = {} as Record<Cutoff, number>;
    const precision = {} as Record<Cutoff, number>;
    for (const cutoff of CUTOFFS) {
      recall[cutoff] = mean(runs.map((run) => run[index]!.recall[cutoff]));
      precision[cutoff] = mean(runs.map((run) => run[index]!.precision[cutoff]));
    }

    return { id: score.id, recall, precision };
  });
}

export function aggregate(perQuestion: readonly QuestionScore[]): AggregateMetric {
  const recall = {} as Record<Cutoff, number>;
  const precision = {} as Record<Cutoff, number>;
  for (const cutoff of CUTOFFS) {
    recall[cutoff] = mean(perQuestion.map((metric) => metric.recall[cutoff]));
    precision[cutoff] = mean(perQuestion.map((metric) => metric.precision[cutoff]));
  }

  return {
    recall,
    precision,
    failedQuestions: perQuestion.filter((metric) => metric.recall[5] === 0).map((m) => m.id),
  };
}
