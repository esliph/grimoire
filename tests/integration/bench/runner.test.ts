import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { loadCorpus, type BenchDocument } from '../../../bench/src/corpus.js';
import { buildGlossary } from '../../../bench/src/glossary.js';
import type { QuestionSet } from '../../../bench/src/questions.js';
import { buildDetailReport, buildReport } from '../../../bench/src/report.js';
import { createRewriter, type CallModel } from '../../../bench/src/rewrite.js';
import { runMeasurement, type Measurement } from '../../../bench/src/runner.js';

const RUNS = 3;

const questionSet: QuestionSet = {
  authorship: { writtenBy: 'Someone', role: 'Support analyst', date: '2026-09-20', consultedDocumentation: false },
  judgments: { judgedBy: 'Another person', role: 'Documentation author', date: '2026-09-22' },
  questionsDigest: 'digest-of-the-questions',
  questions: [
    { id: 'p001', text: 'como cancelo uma nota emitida errada', correctDocuments: ['sem-frontmatter'] },
    { id: 'p002', text: 'como emito nota de servico', correctDocuments: ['emissao-de-nota'] },
  ],
};

const provenance = {
  commit: 'commit-under-test',
  judgmentsDigest: 'digest-of-the-judgments',
  corpusDigest: 'digest-of-the-corpus',
  rewritesDigest: 'digest-of-the-rewrites',
};

// Stable rewrite: the test measures the runner, not the model.
const fakeRewrite: CallModel = async (prompt) =>
  prompt.includes('Domain:') ? 'cancelamento emissao nota fiscal' : 'nota';

const missEverything: CallModel = async () => 'termo-que-nao-existe';

let corpus: BenchDocument[];

beforeAll(async () => {
  corpus = await loadCorpus('tests/fixtures/bench-corpus');
});

function measure(callModel: CallModel): Promise<Measurement> {
  const cachePath = join(mkdtempSync(join(tmpdir(), 'grimoire-run-')), 'cache.json');

  return runMeasurement({
    corpus,
    questionSet,
    rewriter: createRewriter({ cachePath, callModel }),
    glossary: buildGlossary(corpus, 'Emissão de notas fiscais de serviço'),
    runs: RUNS,
  });
}

function reportOf(measurement: Measurement): string {
  return buildReport({
    measurement,
    questionSet,
    corpusSize: corpus.length,
    model: 'claude-opus-5',
    glossaryTokens: 120,
    provenance,
    generatedAt: new Date('2026-09-25T12:00:00Z'),
  });
}

describe('measurement runner', () => {
  it('returns exactly the four configurations of the crossing (FR-0010)', async () => {
    const measurement = await measure(fakeRewrite);

    expect(measurement.configurations.map((result) => result.name).sort()).toEqual([
      'glossary',
      'glossary+linguistics',
      'linguistics',
      'none',
    ]);
  });

  it('keeps one per-question list per repetition, and the per-question mean', async () => {
    const measurement = await measure(fakeRewrite);

    expect(measurement.configurations.map((result) => result.runs.length)).toEqual([RUNS, RUNS, RUNS, RUNS]);
    expect(measurement.configurations.map((result) => result.perQuestion.map((score) => score.id))).toEqual(
      Array.from({ length: 4 }, () => ['p001', 'p002']),
    );
  });

  it('the linguistic variants share the rewrite, and the raw-question rows call no model', async () => {
    let calls = 0;
    const counting: CallModel = async (prompt) => {
      calls += 1;
      return fakeRewrite(prompt);
    };

    await measure(counting);

    expect(calls).toBe(questionSet.questions.length * 2 * RUNS);
  });

  it('reports a rewrite that is only stop words as rejected, with its repetition and reason', async () => {
    const onlyStopWords: CallModel = async () => 'de a o';

    const measurement = await measure(onlyStopWords);

    expect(measurement.rejectedQueries).toContainEqual({
      configuration: 'linguistics',
      run: 0,
      questionId: 'p001',
      kind: 'empty-expression',
      reason: 'empty after stop words',
    });
  });

  it('measures the raw question with each linguistic variant, apart from the four configurations', async () => {
    const measurement = await measure(fakeRewrite);

    expect(measurement.rawQuestion.map((row) => row.withLinguistics).sort()).toEqual([false, true]);
  });
});

describe('report', () => {
  it('presents the four configurations side by side, with intervals and the isolated contribution', async () => {
    const measurement = await measure(fakeRewrite);

    const text = reportOf(measurement);

    expect(text).toContain('| glossary+linguistics |');
    expect(text).toContain('| none |');
    expect(text).toMatch(/isolated contribution/i);
    expect(text).toContain('95% CI');
    expect(text).toMatch(/raw question/i);
    expect(text).toContain('claude-opus-5');
  });

  it('names the failed questions by ID in the failures section', async () => {
    const measurement = await measure(missEverything);

    const text = reportOf(measurement);

    expect(text).toContain('- **p001**');
    expect(text).toContain('- **p002**');
  });

  it('records the roles and the digest of every input', async () => {
    const measurement = await measure(fakeRewrite);

    const text = reportOf(measurement);

    expect(text).toContain('Support analyst');
    expect(text).toContain('Documentation author');
    expect(text).toContain('digest-of-the-questions');
    expect(text).toContain('digest-of-the-judgments');
    expect(text).toContain('digest-of-the-corpus');
    expect(text).toContain('digest-of-the-rewrites');
    expect(text).toContain('commit-under-test');
  });

  it('carries no person name and no question text', async () => {
    const measurement = await measure(missEverything);

    const text = reportOf(measurement);

    expect(text).not.toContain('Someone');
    expect(text).not.toContain('Another person');
    expect(text).not.toContain('como cancelo');
    expect(text).not.toContain('como emito');
  });

  it('puts the question text of each failure in the detail report', async () => {
    const measurement = await measure(missEverything);

    const detail = buildDetailReport({ measurement, questionSet });

    expect(detail).toContain('- **p001** — "como cancelo uma nota emitida errada"');
  });
});
