import { describe, expect, it } from 'vitest';
import { aggregate, meanAcrossRuns, type QuestionMetric } from '../../../bench/src/metrics.js';
import type { QuestionSet } from '../../../bench/src/questions.js';
import { buildDetailReport, buildReport, gateVerdict } from '../../../bench/src/report.js';
import type { ConfigurationName, ConfigurationResult, Measurement, RejectedQuery } from '../../../bench/src/runner.js';

const questionSet: QuestionSet = {
  authorship: { writtenBy: 'Someone', role: 'Support analyst', date: '2026-09-20', consultedDocumentation: false },
  judgments: { judgedBy: 'Another person', role: 'Documentation author', date: '2026-09-22' },
  questionsDigest: 'digest-of-the-questions',
  questions: [
    { id: 'q1', text: 'first question text', correctDocuments: ['a'] },
    { id: 'q2', text: 'second question text', correctDocuments: ['b'] },
  ],
};

const provenance = {
  commit: 'commit-under-test',
  judgmentsDigest: 'digest-of-the-judgments',
  corpusDigest: 'digest-of-the-corpus',
  rewritesDigest: 'digest-of-the-rewrites',
};

const metricOf = (id: string, recall5: number): QuestionMetric => ({
  id,
  recall: { 5: recall5, 10: recall5 },
  precision: { 5: 0, 10: 0 },
  retrieved: [],
});

/** `recallPerRun[run]` holds the recall@5 of q1 and q2 in that repetition. */
function configuration(
  name: ConfigurationName,
  recallPerRun: readonly (readonly [number, number])[],
): ConfigurationResult {
  const runs = recallPerRun.map(([first, second]) => [metricOf('q1', first), metricOf('q2', second)]);
  const perQuestion = meanAcrossRuns(runs);

  return {
    name,
    withGlossary: name.startsWith('glossary'),
    withLinguistics: name.endsWith('linguistics'),
    runs,
    perQuestion,
    aggregate: aggregate(perQuestion),
  };
}

function measurementOf(
  recalls: Record<ConfigurationName, number>,
  rejectedQueries: readonly RejectedQuery[] = [],
): Measurement {
  const configurations = (Object.keys(recalls) as ConfigurationName[]).map((name) =>
    configuration(name, [[recalls[name], recalls[name]]]),
  );

  return { configurations, rawQuestion: [], rejectedQueries };
}

function reportOf(measurement: Measurement): string {
  return buildReport({
    measurement,
    questionSet,
    corpusSize: 120,
    model: 'claude-opus-5',
    glossaryTokens: 1000,
    provenance,
    generatedAt: new Date('2026-09-25T12:00:00Z'),
  });
}

const withBest = (best: ConfigurationResult): Measurement => {
  const measurement = measurementOf(staircase);

  return { ...measurement, configurations: [best, ...measurement.configurations.slice(1)] };
};

const staircase: Record<ConfigurationName, number> = {
  'glossary+linguistics': 0.95,
  glossary: 0.7,
  linguistics: 0.5,
  none: 0.3,
};

describe('gateVerdict', () => {
  it('states the interval and cites OD-0003 when the CI crosses 85%', () => {
    const verdict = gateVerdict(0.86, { low: 0.75, high: 0.95 });

    expect(verdict).toContain('** MET —');
    expect(verdict).toContain('[75.0%, 95.0%]');
    expect(verdict).toContain('OD-0003');
  });

  it('does not cite OD-0003 when the whole CI is above 85%', () => {
    const verdict = gateVerdict(0.95, { low: 0.9, high: 0.99 });

    expect(verdict).toContain('** MET —');
    expect(verdict).not.toContain('OD-0003');
  });

  it('declares NOT MET below 85%, citing OD-0003 when the CI crosses it', () => {
    const verdict = gateVerdict(0.8, { low: 0.7, high: 0.9 });

    expect(verdict).toContain('** NOT MET —');
    expect(verdict).toContain('OD-0003');
  });

  it('cites OD-0003 when the upper bound is exactly 85% with the point below', () => {
    const verdict = gateVerdict(0.8, { low: 0.7, high: 0.85 });

    expect(verdict).toContain('OD-0003');
  });

  it('cites OD-0003 when the lower bound is exactly 85% with the point above', () => {
    const verdict = gateVerdict(0.9, { low: 0.85, high: 0.95 });

    expect(verdict).toContain('OD-0003');
  });

  it('counts a mean that is 85% up to floating-point error as meeting the gate', () => {
    const verdict = gateVerdict(0.8499999999999999, { low: 0.8, high: 0.9 });

    expect(verdict).toContain('** MET —');
  });
});

describe('buildReport', () => {
  it('lets Slice 1 start when the best recall@5 is 85% up to floating-point error', () => {
    const measurement = measurementOf(staircase);
    const [best, ...others] = measurement.configurations;
    const nearlyExact = { ...best!, aggregate: { ...best!.aggregate, recall: { 5: 0.8499999999999999, 10: 1 } } };

    const text = reportOf({ ...measurement, configurations: [nearlyExact, ...others] });

    expect(text).toContain('Slice 1 may start as specified');
  });

  it('makes the start of Slice 1 conditional on the point criterion when the CI crosses 85%', () => {
    const text = reportOf(withBest(configuration('glossary+linguistics', [[0.8, 1]])));

    expect(text).toContain(
      'By the point criterion (FR-0011), Slice 1 may start as specified; the rule for the interval is OD-0003',
    );
  });

  it('states plainly that Slice 1 may start when the whole CI is above 85%', () => {
    const text = reportOf(measurementOf(staircase));

    expect(text).toContain('Slice 1 may start as specified.');
    expect(text).not.toContain('point criterion');
  });

  it('makes the halt of Slice 1 conditional on the point criterion when the CI crosses 85%', () => {
    const text = reportOf(withBest(configuration('glossary+linguistics', [[0.6, 1]])));

    expect(text).toContain(
      'By the point criterion (FR-0011), Slice 1 does **not** start as specified; the rule for the interval is OD-0003',
    );
  });

  it('states that the CI of the best configuration is not corrected for choosing the maximum of four', () => {
    const text = reportOf(measurementOf(staircase));

    expect(text).toContain(
      'The interval of the best configuration is not corrected for choosing the maximum among four configurations (OD-0003).',
    );
  });

  it('keeps Slice 1 from starting when the best recall@5 is below 85%', () => {
    const text = reportOf(measurementOf({ ...staircase, 'glossary+linguistics': 0.8 }));

    expect(text).toContain('Slice 1 does **not** start as specified.');
    expect(text).not.toContain('point criterion');
  });

  it('computes each contribution as the configuration with the variable minus the one without it', () => {
    const text = reportOf(measurementOf(staircase));

    expect(text).toMatch(/\| Glossary \| \+40\.0 p\.p\., [^|]+ \| \+45\.0 p\.p\., [^|]+ \|/);
    expect(text).toMatch(/\| Linguistics \| \+20\.0 p\.p\., [^|]+ \| \+25\.0 p\.p\., [^|]+ \|/);
  });

  it('elects the configuration with the highest recall@5, not the first one', () => {
    const text = reportOf(measurementOf({ ...staircase, linguistics: 0.99 }));

    expect(text).toContain('**Best configuration:** linguistics');
  });

  it('reports the median and the min–max of recall@5 across the repetitions', () => {
    const measurement = measurementOf(staircase);
    const spread = configuration('none', [[0.2, 0.2], [0.6, 0.6], [1, 1]]);
    const configurations = measurement.configurations.map((result) => (result.name === 'none' ? spread : result));

    const text = reportOf({ ...measurement, configurations });

    expect(text).toContain('60.0% (20.0%–100.0%)');
  });

  it('lists the recall@5 of every question in all four configurations', () => {
    const text = reportOf(measurementOf(staircase));

    expect(text).toContain('| Question | glossary+linguistics | glossary | linguistics | none |');
    expect(text).toContain('| q1 | 95.0% | 70.0% | 50.0% | 30.0% |');
    expect(text).toContain('| q2 | 95.0% | 70.0% | 50.0% | 30.0% |');
  });

  it('lists a rejected query by configuration, repetition and question, with no expression', () => {
    const rejected: RejectedQuery = {
      configuration: 'glossary',
      run: 1,
      questionId: 'q2',
      kind: 'fts5-syntax',
      reason: 'fts5: syntax error near "secret-expression"',
    };

    const text = reportOf(measurementOf(staircase, [rejected]));

    expect(text).toContain('## Rejected queries');
    expect(text).toContain('- glossary, repetition 2, question q2: FTS5 syntax');
    expect(text).not.toContain('secret-expression');
  });

  it('tells an empty expression apart from an FTS5 syntax error in the category', () => {
    const rejected: RejectedQuery = {
      configuration: 'none',
      run: null,
      questionId: 'q1',
      kind: 'empty-expression',
      reason: 'empty after stop words',
    };

    const text = reportOf(measurementOf(staircase, [rejected]));

    expect(text).toContain('- none, no repetition, question q1: empty expression');
    expect(text).not.toContain('FTS5 syntax');
  });

  it('labels the digest as covering the rewrites this run used', () => {
    const text = reportOf(measurementOf(staircase));

    expect(text).toContain('- Rewrites used sha256 (entries this run read or wrote, sorted by key, JSON):');
    expect(text).not.toContain('Rewrite cache sha256');
  });
});

describe('buildDetailReport', () => {
  it('shows the repetition of each rejected query', () => {
    const rejected: RejectedQuery = {
      configuration: 'glossary',
      run: 1,
      questionId: 'q2',
      kind: 'fts5-syntax',
      reason: 'fts5: syntax error',
    };

    const text = buildDetailReport({ measurement: measurementOf(staircase, [rejected]), questionSet });

    expect(text).toContain('## Rejected queries');
    expect(text).toContain('- glossary, repetition 2, question q2: FTS5 syntax — fts5: syntax error');
  });

  it('says there was no repetition for a rejected raw question', () => {
    const rejected: RejectedQuery = {
      configuration: 'none',
      run: null,
      questionId: 'q1',
      kind: 'empty-expression',
      reason: 'empty expression',
    };

    const text = buildDetailReport({ measurement: measurementOf(staircase, [rejected]), questionSet });

    expect(text).toContain('- none, no repetition, question q1: empty expression — empty expression');
  });
});
