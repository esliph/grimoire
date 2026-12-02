import type { BenchDocument } from './corpus.js';
import type { Glossary } from './glossary.js';
import { LINGUISTICS_OFF, LINGUISTICS_ON } from './linguistics.js';
import {
  aggregate,
  CUTOFFS,
  meanAcrossRuns,
  measureQuestion,
  type AggregateMetric,
  type QuestionMetric,
  type QuestionScore,
} from './metrics.js';
import type { QuestionSet, ReferenceQuestion } from './questions.js';
import type { Rewriter } from './rewrite.js';
import { buildIndex, QueryRejected, type BenchIndex, type RejectionKind, type SearchResult } from './search-index.js';

// At least three repetitions, so that the report shows the spread of the rewrite (OD-0003).
export const REWRITE_RUNS = 3;

const SEARCH_LIMIT = Math.max(...CUTOFFS);

export type ConfigurationName = 'glossary+linguistics' | 'glossary' | 'linguistics' | 'none';

export type ConfigurationResult = {
  name: ConfigurationName;
  withGlossary: boolean;
  withLinguistics: boolean;
  runs: readonly (readonly QuestionMetric[])[];
  perQuestion: readonly QuestionScore[];
  aggregate: AggregateMetric;
};

export type RawQuestionResult = {
  withLinguistics: boolean;
  perQuestion: readonly QuestionMetric[];
  aggregate: AggregateMetric;
};

export type RejectedQuery = {
  configuration: string;
  run: number | null;
  questionId: string;
  kind: RejectionKind;
  reason: string;
};

export type Measurement = {
  configurations: readonly ConfigurationResult[];
  rawQuestion: readonly RawQuestionResult[];
  rejectedQueries: readonly RejectedQuery[];
};

type PlannedQuery = { question: ReferenceQuestion; query: string };

type ArmRewrites = { withGlossary: PlannedQuery[][]; withoutGlossary: PlannedQuery[][] };

type Indexes = { withLinguistics: BenchIndex; withoutLinguistics: BenchIndex };

type Where = { configuration: string; run: number | null };

function nameFor(withGlossary: boolean, withLinguistics: boolean): ConfigurationName {
  if (withGlossary && withLinguistics) return 'glossary+linguistics';
  if (withGlossary) return 'glossary';
  if (withLinguistics) return 'linguistics';
  return 'none';
}

const indexFor = (indexes: Indexes, withLinguistics: boolean): BenchIndex =>
  withLinguistics ? indexes.withLinguistics : indexes.withoutLinguistics;

async function rewriteArm(
  questions: readonly ReferenceQuestion[],
  rewriter: Rewriter,
  glossary: Glossary | null,
  runs: number,
): Promise<PlannedQuery[][]> {
  const perRun: PlannedQuery[][] = [];
  for (let run = 0; run < runs; run += 1) {
    const planned: PlannedQuery[] = [];
    for (const question of questions) {
      planned.push({ question, query: await rewriter.rewrite(question, glossary, run) });
    }

    perRun.push(planned);
  }

  return perRun;
}

function searchOrRecord(
  index: BenchIndex,
  planned: PlannedQuery,
  rejected: RejectedQuery[],
  where: Where,
): SearchResult[] {
  try {
    return index.search(planned.query, SEARCH_LIMIT);
  } catch (error) {
    if (!(error instanceof QueryRejected)) throw error;

    rejected.push({ ...where, questionId: planned.question.id, kind: error.kind, reason: error.message });
    return [];
  }
}

function measureRun(
  index: BenchIndex,
  queries: readonly PlannedQuery[],
  rejected: RejectedQuery[],
  where: Where,
): QuestionMetric[] {
  return queries.map((planned) =>
    measureQuestion(planned.question, searchOrRecord(index, planned, rejected, where)),
  );
}

function measureConfigurations(
  rewrites: ArmRewrites,
  indexes: Indexes,
  rejected: RejectedQuery[],
): ConfigurationResult[] {
  const configurations: ConfigurationResult[] = [];
  for (const withGlossary of [true, false]) {
    for (const withLinguistics of [true, false]) {
      const name = nameFor(withGlossary, withLinguistics);
      const index = indexFor(indexes, withLinguistics);
      const armRewrites = withGlossary ? rewrites.withGlossary : rewrites.withoutGlossary;
      const runs = armRewrites.map((queries, run) => measureRun(index, queries, rejected, { configuration: name, run }));
      const perQuestion = meanAcrossRuns(runs);

      configurations.push({ name, withGlossary, withLinguistics, runs, perQuestion, aggregate: aggregate(perQuestion) });
    }
  }

  return configurations;
}

function measureRawQuestion(
  questions: readonly ReferenceQuestion[],
  indexes: Indexes,
  rejected: RejectedQuery[],
): RawQuestionResult[] {
  const queries = questions.map((question) => ({ question, query: question.text }));

  return [true, false].map((withLinguistics) => {
    const configuration = withLinguistics ? 'raw question+linguistics' : 'raw question';
    const perQuestion = measureRun(indexFor(indexes, withLinguistics), queries, rejected, { configuration, run: null });

    return { withLinguistics, perQuestion, aggregate: aggregate(perQuestion) };
  });
}

export async function runMeasurement(options: {
  corpus: readonly BenchDocument[];
  questionSet: QuestionSet;
  rewriter: Rewriter;
  glossary: Glossary;
  runs: number;
}): Promise<Measurement> {
  const { questions } = options.questionSet;
  const rewrites: ArmRewrites = {
    withGlossary: await rewriteArm(questions, options.rewriter, options.glossary, options.runs),
    withoutGlossary: await rewriteArm(questions, options.rewriter, null, options.runs),
  };

  const indexes: Indexes = {
    withLinguistics: buildIndex(options.corpus, LINGUISTICS_ON),
    withoutLinguistics: buildIndex(options.corpus, LINGUISTICS_OFF),
  };
  const rejectedQueries: RejectedQuery[] = [];
  try {
    return {
      configurations: measureConfigurations(rewrites, indexes, rejectedQueries),
      rawQuestion: measureRawQuestion(questions, indexes, rejectedQueries),
      rejectedQueries,
    };
  } finally {
    indexes.withLinguistics.close();
    indexes.withoutLinguistics.close();
  }
}
