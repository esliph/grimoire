import { aggregate, type QuestionMetric, type QuestionScore } from './metrics.js';
import type { QuestionSet, ReferenceQuestion } from './questions.js';
import type { ConfigurationName, ConfigurationResult, Measurement, RawQuestionResult, RejectedQuery } from './runner.js';
import type { RejectionKind } from './search-index.js';
import {
  BOOTSTRAP_RESAMPLES,
  bootstrapMeanCi,
  median,
  pairedBootstrapDeltaCi,
  seededRandom,
  type Interval,
} from './stats.js';

export const RECALL_5_GATE = 0.85;

const BOOTSTRAP_SEED = 20_260_909;

const CONFIGURATION_ORDER: readonly ConfigurationName[] = [
  'glossary+linguistics',
  'glossary',
  'linguistics',
  'none',
];

export type Provenance = {
  commit: string;
  judgmentsDigest: string;
  corpusDigest: string;
  rewritesDigest: string;
};

export type ReportOptions = {
  measurement: Measurement;
  questionSet: QuestionSet;
  corpusSize: number;
  model: string;
  glossaryTokens: number;
  provenance: Provenance;
  generatedAt: Date;
};

const pct = (value: number): string => `${(value * 100).toFixed(1)}%`;

const points = (value: number): string => `${value >= 0 ? '+' : ''}${(value * 100).toFixed(1)} p.p.`;

const range = (interval: Interval): string => `[${pct(interval.low)}, ${pct(interval.high)}]`;

const recall5 = (scores: readonly QuestionScore[]): number[] => scores.map((score) => score.recall[5]);

const freshRandom = (): (() => number) => seededRandom(BOOTSTRAP_SEED);

const yesNo = (value: boolean): string => (value ? 'yes' : 'no');

const retrievedLine = (metric: QuestionMetric | undefined): string =>
  metric === undefined || metric.retrieved.length === 0 ? '(empty)' : metric.retrieved.slice(0, 5).join(', ');

function configurationNamed(measurement: Measurement, name: ConfigurationName): ConfigurationResult {
  const found = measurement.configurations.find((result) => result.name === name);
  if (found === undefined) throw new Error(`the measurement has no "${name}" configuration`);

  return found;
}

function orderedConfigurations(measurement: Measurement): ConfigurationResult[] {
  return CONFIGURATION_ORDER.map((name) => configurationNamed(measurement, name));
}

function questionOf(questionSet: QuestionSet, id: string): ReferenceQuestion {
  const found = questionSet.questions.find((question) => question.id === id);
  if (found === undefined) throw new Error(`the results cite the unknown question ${id}`);

  return found;
}

// A mean of thirds that is exactly 85% can land one ulp below it.
const GATE_TOLERANCE = 1e-9;

const meetsGate = (recall: number): boolean => recall >= RECALL_5_GATE - GATE_TOLERANCE;

const crossesGate = (interval: Interval): boolean =>
  interval.low <= RECALL_5_GATE + GATE_TOLERANCE && interval.high >= RECALL_5_GATE - GATE_TOLERANCE;

export function gateVerdict(point: number, interval: Interval): string {
  const met = meetsGate(point);
  const crosses = crossesGate(interval);
  const verdict =
    `**Gate (recall@5 ≥ ${pct(RECALL_5_GATE)}):** ${met ? 'MET' : 'NOT MET'} — ` +
    `recall@5 is ${pct(point)}, 95% CI ${range(interval)}.`;

  if (!crosses) return verdict;

  return (
    `${verdict} The interval crosses the threshold, so the point value alone does not settle ` +
    'the verdict; the rule for that case is open (OD-0003).'
  );
}

function headerSection(options: ReportOptions): string[] {
  const { questionSet, measurement } = options;
  const repetitions = measurement.configurations[0]?.runs.length ?? 0;

  return [
    '# Retrieval measurement — Slice 0.5',
    '',
    `**Generated at:** ${options.generatedAt.toISOString()}`,
    `**Corpus:** ${options.corpusSize} documents`,
    `**Questions:** ${questionSet.questions.length}, written by the role "${questionSet.authorship.role}" on ${questionSet.authorship.date}`,
    `**Consulted the documentation while writing:** ${yesNo(questionSet.authorship.consultedDocumentation)}`,
    `**Judged by:** the role "${questionSet.judgments.role}" on ${questionSet.judgments.date}`,
    `**Model of the rewrite step:** ${options.model}, constant across the four configurations`,
    `**Rewrite repetitions:** ${repetitions} per question and glossary arm`,
    `**Glossary context cost:** ${options.glossaryTokens} tokens`,
    '',
  ];
}

function designSection(): string[] {
  return [
    '## Experimental design',
    '',
    'The four configurations cross two independent variables: taxonomy glossary',
    'present or absent, and morphological and synonym handling present or',
    'absent.',
    '',
    'Both glossary arms run **the same rewrite step**, one with the glossary in',
    'context and one without. The alternative — comparing a glossary-informed',
    'rewrite against the raw question — would change two things in one variable.',
    '',
    'Rewrites are computed once per glossary arm and repetition, and **reused**',
    'across both linguistic variants. The rewrite cache is part of the result of',
    'this measurement.',
    '',
    'The linguistic arm runs with no synonym dictionary: there is no source for',
    'one yet (OD-0002). The measured linguistic contribution is stemming,',
    'diacritics and stop words only.',
    '',
    'The bench measures this rewriter, not the production path: in production',
    "the rewriter is the consumer's agent, and language partitions, filters and",
    'type and recency boosts are not in the bench.',
    '',
  ];
}

function recallAcrossRuns(result: ConfigurationResult): string {
  const perRun = result.runs.map((run) => aggregate(run).recall[5]);

  return `${pct(median(perRun))} (${pct(Math.min(...perRun))}–${pct(Math.max(...perRun))})`;
}

function configurationRow(result: ConfigurationResult): string {
  const interval = bootstrapMeanCi(recall5(result.perQuestion), freshRandom());
  const { recall, precision } = result.aggregate;

  return (
    `| ${result.name} | ${yesNo(result.withGlossary)} | ${yesNo(result.withLinguistics)} | ` +
    `${pct(recall[5])} ${range(interval)} | ${recallAcrossRuns(result)} | ${pct(recall[10])} | ` +
    `${pct(precision[5])} | ${pct(precision[10])} |`
  );
}

function configurationsSection(results: readonly ConfigurationResult[]): string[] {
  return [
    '## The four configurations, side by side',
    '',
    'recall@5 carries its 95% CI from a per-question bootstrap. The next column',
    'is the median and the min–max of recall@5 across the rewrite repetitions.',
    '',
    '| Configuration | Glossary | Linguistics | recall@5 (95% CI) | recall@5 across runs, median (min–max) | recall@10 | precision@5 | precision@10 |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...results.map(configurationRow),
    '',
  ];
}

function contribution(withVariable: ConfigurationResult, without: ConfigurationResult): string {
  const delta = withVariable.aggregate.recall[5] - without.aggregate.recall[5];
  const interval = pairedBootstrapDeltaCi(
    recall5(withVariable.perQuestion),
    recall5(without.perQuestion),
    freshRandom(),
  );

  return `${points(delta)}, 95% CI [${points(interval.low)}, ${points(interval.high)}]`;
}

function contributionSection(measurement: Measurement): string[] {
  const both = configurationNamed(measurement, 'glossary+linguistics');
  const glossary = configurationNamed(measurement, 'glossary');
  const linguistics = configurationNamed(measurement, 'linguistics');
  const none = configurationNamed(measurement, 'none');

  return [
    '## Isolated contribution of each variable',
    '',
    'In percentage points of recall@5, with the 95% CI of a paired per-question',
    'bootstrap: each question is compared with itself across the two configurations.',
    '',
    '| Variable | Over the "none" baseline | Over the other variable already on |',
    '| --- | --- | --- |',
    `| Glossary | ${contribution(glossary, none)} | ${contribution(both, linguistics)} |`,
    `| Linguistics | ${contribution(linguistics, none)} | ${contribution(both, glossary)} |`,
    '',
    'Whether the glossary is justified is read from its paired CI; the rule for',
    'turning that interval into a decision is open (OD-0003). If the glossary row',
    'shows no gain, FR-0021 is reassessed before implementation.',
    '',
  ];
}

function rawQuestionRow(row: RawQuestionResult): string {
  const interval = bootstrapMeanCi(recall5(row.perQuestion), freshRandom());
  const { recall, precision } = row.aggregate;

  return (
    `| raw question | no | ${yesNo(row.withLinguistics)} | ${pct(recall[5])} ${range(interval)} | ` +
    `${pct(recall[10])} | ${pct(precision[5])} | ${pct(precision[10])} |`
  );
}

function rawQuestionSection(rows: readonly RawQuestionResult[]): string[] {
  return [
    '## Diagnostic: the raw question, outside the gate',
    '',
    'These rows search the question text as written, with no rewrite and no API',
    'call. The difference to the table above is what the rewriter contributes.',
    '',
    '| Configuration | Glossary | Linguistics | recall@5 (95% CI) | recall@10 | precision@5 | precision@10 |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...rows.map(rawQuestionRow),
    '',
  ];
}

function bestOf(results: readonly ConfigurationResult[]): ConfigurationResult {
  return results.reduce((best, result) =>
    result.aggregate.recall[5] > best.aggregate.recall[5] ? result : best,
  );
}

function gateConsequence(met: boolean, crosses: boolean): string {
  const prefix = crosses ? 'By the point criterion (FR-0011), ' : '';
  const suffix = crosses ? '; the rule for the interval is OD-0003.' : '.';

  if (met) {
    return `${prefix}Slice 1 may start as specified${suffix} The winning tuning is the starting point of the default tuning.`;
  }

  return (
    `${prefix}Slice 1 does **not** start as specified${suffix} ` +
    'The hybrid retrieval discussion comes first, and the spec is revised. The read-operation contract does not change in that case.'
  );
}

function gateSection(best: ConfigurationResult): string[] {
  const interval = bootstrapMeanCi(recall5(best.perQuestion), freshRandom());
  const met = meetsGate(best.aggregate.recall[5]);

  return [
    '## Decision gate',
    '',
    `**Best configuration:** ${best.name}`,
    gateVerdict(best.aggregate.recall[5], interval),
    '',
    gateConsequence(met, crossesGate(interval)),
    '',
    'The interval of the best configuration is not corrected for choosing the maximum among four configurations (OD-0003).',
    '',
    'Precision is measured and reported above, but **has no threshold**: it goes',
    'into the record so that future degradation is detectable by comparison.',
    '',
  ];
}

function failuresSection(results: readonly ConfigurationResult[]): string[] {
  const lines = [
    '## Questions that failed, per configuration',
    '',
    'Recall@5 equal to zero in every repetition. The most useful list in this',
    'report: it shows what kind of vocabulary divergence survives the mitigations.',
    '',
  ];

  for (const result of results) {
    const failures = result.aggregate.failedQuestions;
    lines.push(`### ${result.name}`, '');

    if (failures.length === 0) {
      lines.push('No question with recall@5 of zero.', '');
      continue;
    }

    lines.push(...failures.map((id) => `- **${id}**`), '');
  }

  return lines;
}

function rejectedLabel(rejected: RejectedQuery): string {
  const run = rejected.run === null ? 'no repetition' : `repetition ${rejected.run + 1}`;

  return `${rejected.configuration}, ${run}, question ${rejected.questionId}`;
}

const REJECTION_CATEGORY: Record<RejectionKind, string> = {
  'fts5-syntax': 'FTS5 syntax',
  'empty-expression': 'empty expression',
};

function rejectedSection(measurement: Measurement): string[] {
  const lines = ['## Rejected queries', ''];

  if (measurement.rejectedQueries.length === 0) {
    lines.push('No query was rejected.', '');
    return lines;
  }

  for (const rejected of measurement.rejectedQueries) {
    lines.push(`- ${rejectedLabel(rejected)}: ${REJECTION_CATEGORY[rejected.kind]}`);
  }

  lines.push('');
  return lines;
}

function perQuestionSection(best: ConfigurationResult): string[] {
  return [
    `## Per-question values, in the best configuration (${best.name})`,
    '',
    '| Question | recall@5 | recall@10 | precision@5 |',
    '| --- | --- | --- | --- |',
    ...best.perQuestion.map(
      (score) =>
        `| ${score.id} | ${pct(score.recall[5])} | ${pct(score.recall[10])} | ${pct(score.precision[5])} |`,
    ),
    '',
  ];
}

function allConfigurationsPerQuestionSection(results: readonly ConfigurationResult[]): string[] {
  const [first] = results;
  if (first === undefined) return [];

  return [
    '## recall@5 per question, in every configuration',
    '',
    `| Question | ${results.map((result) => result.name).join(' | ')} |`,
    `| --- | ${results.map(() => '---').join(' | ')} |`,
    ...first.perQuestion.map((score, index) => {
      const cells = results.map((result) => pct(result.perQuestion[index]!.recall[5]));
      return `| ${score.id} | ${cells.join(' | ')} |`;
    }),
    '',
  ];
}

function provenanceSection(options: ReportOptions): string[] {
  const { provenance, questionSet } = options;

  return [
    '## Provenance',
    '',
    `- Bench commit: ${provenance.commit}`,
    `- Questions sha256: ${questionSet.questionsDigest}`,
    `- Judgments sha256: ${provenance.judgmentsDigest}`,
    `- Corpus manifest sha256: ${provenance.corpusDigest}`,
    `- Rewrites used sha256 (entries this run read or wrote, sorted by key, JSON): ${provenance.rewritesDigest}`,
    `- Bootstrap: seed ${BOOTSTRAP_SEED}, ${BOOTSTRAP_RESAMPLES} resamples`,
    '',
  ];
}

export function buildReport(options: ReportOptions): string {
  const results = orderedConfigurations(options.measurement);
  const best = bestOf(results);

  const lines = [
    ...headerSection(options),
    ...designSection(),
    ...configurationsSection(results),
    ...contributionSection(options.measurement),
    ...rawQuestionSection(options.measurement.rawQuestion),
    ...gateSection(best),
    ...failuresSection(results),
    ...rejectedSection(options.measurement),
    ...allConfigurationsPerQuestionSection(results),
    ...perQuestionSection(best),
    ...provenanceSection(options),
  ];

  return `${lines.join('\n')}\n`;
}

function detailFailure(question: ReferenceQuestion, retrieved: readonly string[]): string[] {
  return [
    `- **${question.id}** — "${question.text}"`,
    `  - expected: ${question.correctDocuments.join(', ')}`,
    ...retrieved,
  ];
}

function configurationDetail(result: ConfigurationResult, questionSet: QuestionSet): string[] {
  const lines = [`### ${result.name}`, ''];
  const failures = result.aggregate.failedQuestions;

  if (failures.length === 0) {
    lines.push('No question with recall@5 of zero.', '');
    return lines;
  }

  for (const id of failures) {
    const retrieved = result.runs.map(
      (run, index) => `  - repetition ${index + 1} retrieved: ${retrievedLine(run.find((metric) => metric.id === id))}`,
    );
    lines.push(...detailFailure(questionOf(questionSet, id), retrieved));
  }

  lines.push('');
  return lines;
}

function rawQuestionDetail(row: RawQuestionResult, questionSet: QuestionSet): string[] {
  const lines = [`### raw question, linguistics ${row.withLinguistics ? 'on' : 'off'}`, ''];
  const failures = row.aggregate.failedQuestions;

  if (failures.length === 0) {
    lines.push('No question with recall@5 of zero.', '');
    return lines;
  }

  for (const id of failures) {
    const retrieved = [`  - retrieved: ${retrievedLine(row.perQuestion.find((metric) => metric.id === id))}`];
    lines.push(...detailFailure(questionOf(questionSet, id), retrieved));
  }

  lines.push('');
  return lines;
}

export function buildDetailReport(options: { measurement: Measurement; questionSet: QuestionSet }): string {
  const { measurement, questionSet } = options;

  const lines = [
    '# Retrieval measurement — Slice 0.5, detail',
    '',
    'Question text, expected and retrieved documents. Not versioned.',
    '',
    '## Failures per configuration',
    '',
    ...orderedConfigurations(measurement).flatMap((result) => configurationDetail(result, questionSet)),
    '## Failures of the raw question',
    '',
    ...measurement.rawQuestion.flatMap((row) => rawQuestionDetail(row, questionSet)),
    '## Rejected queries',
    '',
    ...(measurement.rejectedQueries.length === 0
      ? ['No query was rejected.']
      : measurement.rejectedQueries.map(
          (rejected) => `- ${rejectedLabel(rejected)}: ${REJECTION_CATEGORY[rejected.kind]} — ${rejected.reason}`,
        )),
  ];

  return `${lines.join('\n')}\n`;
}
