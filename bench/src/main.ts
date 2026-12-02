import { mkdirSync, writeFileSync } from 'node:fs';
import { loadCorpus } from './corpus.js';
import { buildGlossary, glossaryAsText } from './glossary.js';
import { corpusManifestDigest, fileDigest } from './provenance.js';
import { loadQuestions } from './questions.js';
import { buildDetailReport, buildReport } from './report.js';
import { createRewriter, createTokenCounter, REWRITE_MODEL } from './rewrite.js';
import { REWRITE_RUNS, runMeasurement } from './runner.js';

const OUTPUT_DIR = 'bench/output';
const REWRITES_PATH = `${OUTPUT_DIR}/rewrites.json`;

function required(name: string, description: string): string {
  const value = process.env[name];
  if (value === undefined || value === '') throw new Error(`${name} is required: ${description}`);

  return value;
}

const corpusRoot = process.env.GRIMOIRE_BENCH_CORPUS ?? 'bench/corpus';
const questionsPath = process.env.GRIMOIRE_BENCH_QUESTIONS ?? 'bench/questions.yaml';
const judgmentsPath = process.env.GRIMOIRE_BENCH_JUDGMENTS ?? 'bench/judgments.yaml';
const domainDescription = required('GRIMOIRE_BENCH_DOMAIN', 'a single line describing the domain, which goes into the glossary');
const commit = required('GRIMOIRE_BENCH_COMMIT', 'the commit of the bench, taken from the host with `git rev-parse HEAD`');

const corpus = await loadCorpus(corpusRoot);
if (corpus.length < 100 || corpus.length > 300) {
  throw new Error(`the corpus has ${corpus.length} documents; FR-0009 requires between 100 and 300 real documents`);
}

const questionSet = await loadQuestions({ questions: questionsPath, judgments: judgmentsPath }, corpus);

const glossary = buildGlossary(corpus, domainDescription);
const glossaryTokens = await createTokenCounter()(glossaryAsText(glossary));

const measurement = await runMeasurement({
  corpus,
  questionSet,
  rewriter: createRewriter({ cachePath: REWRITES_PATH }),
  glossary,
  runs: REWRITE_RUNS,
});

const report = buildReport({
  measurement,
  questionSet,
  corpusSize: corpus.length,
  model: REWRITE_MODEL,
  glossaryTokens,
  provenance: {
    commit,
    judgmentsDigest: await fileDigest(judgmentsPath),
    corpusDigest: await corpusManifestDigest(corpusRoot, corpus),
    rewritesDigest: await fileDigest(REWRITES_PATH),
  },
  generatedAt: new Date(),
});

mkdirSync(OUTPUT_DIR, { recursive: true });
writeFileSync(`${OUTPUT_DIR}/report.md`, report, 'utf8');
writeFileSync(`${OUTPUT_DIR}/report-detail.md`, buildDetailReport({ measurement, questionSet }), 'utf8');

process.stdout.write(report);
