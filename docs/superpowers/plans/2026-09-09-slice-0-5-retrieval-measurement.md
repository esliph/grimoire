# Grimoire · Slice 0.5 — Measured validation of the retrieval thesis: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Project:** Grimoire — organization [`esliph`](https://github.com/esliph), repository `github.com/esliph/grimoire`.

**Goal:** Produce a dated record, with numbers, stating whether the thesis "lexical search plus a vocabulary glossary is enough" holds on a real corpus — and which of the four configurations wins, with the isolated contribution of each of the two mitigation variables.

**Architecture:** A disposable bench in `bench/`, isolated from `src/` by a checked boundary rule. It indexes a real corpus in SQLite/FTS5, submits 30 to 50 questions written by someone who supports users, and runs the cross of two independent variables — glossary present or absent, morphological and synonym handling present or absent. The query rewriting step uses the Claude API and is **cached on disk**, so that the linguistic variable does not re-roll the rewriting and the two variables stay truly isolated.

**Tech Stack:** TypeScript on Node.js 22 · `better-sqlite3` with FTS5 and BM25 · `natural` (Portuguese Snowball algorithm) · `@anthropic-ai/sdk` with `claude-opus-5` · `yaml` · `gray-matter` · Vitest 3 · Docker Compose (the same as in Slice 0)

**Spec:** [`docs/superpowers/specs/2026-09-09-grimoire-slices-0-1-design.md`](../specs/2026-09-09-grimoire-slices-0-1-design.md) — section "Slice 0.5 — Measured validation of the retrieval thesis" (FR-0009 to FR-0011, and FR-0043, which the spec calls RF-011a), Scenario 7, and criteria CS-011 to CS-014.

**Canon:** the norm lives in [`docs/requirements/`](../../requirements/) (`FR`, `NFR`, `CON`) and [`docs/CONSTITUTION.md`](../../CONSTITUTION.md); the spec keeps the rationale and the `CS-xxx` criteria. When they diverge, the canon wins. Canon artifacts are written through the `kanon` skill. Index: [`AGENTS.md`](../../../AGENTS.md).

**Prerequisite:** [Slice 0](2026-09-09-slice-0-execution-foundation.md) completed — the container cycle and the `pnpm verify` command exist. **This slice is an execution prerequisite of** [Slice 1](2026-09-09-slice-1-read-path.md).

## Global Constraints

- **What crosses the boundary into Slice 1 is not the code, it is the parameters** (FR-0043). The bench does not go through project registration, does not build a publishable artifact, does not expose read operations and is not maintained after the measurement. Only the winning tuning configuration and the shape of the glossary travel.
- **The questions are written by someone who supports users, not by whoever wrote the documentation** (FR-0009). Replacing that person with whoever wrote the documentation cancels the vocabulary divergence under test and measures the wrong thing. Authorship is a mandatory, validated field.
- **Questions first, judgement second** (OD-0001, interim option). Naming the correct documents requires knowing the documentation, which the question writer must not consult. So the two are separate records: `bench/questions.yaml` (authorship and question text, no documents) is frozen first and its sha256 recorded; then someone who knows the documentation fills `bench/judgments.yaml` (who judged, role, date, the frozen file's sha256, the correct documents per question), before any run. The bench refuses judgments whose recorded sha256 differs from the questions file.
- **Real corpus of between 100 and 300 documents.** A synthetic corpus is no substitute — it would invalidate the reference questions.
- **Set of 30 to 50 questions**, each with a known set of documents that answer it, **established before any measurement** — by the judgement above, after the questions were frozen.
- **Metrics, without ambiguity** (FR-0009):
  - **Recall@k** (`recall@k`) = fraction of a question's correct documents that appear among the first `k` results. Measured at `k = 5` and `k = 10`.
  - **Precision@k** (`precision@k`) = fraction of the first `k` results that are correct documents. The denominator is `k`, always — not the number of results returned. Measured at the same cutoffs.
  - **Aggregation by the mean across questions** (macro-average), never over the total of question-document pairs. Each question weighs the same.
- **Gate:** recall@5 ≥ 85%, as the mean across questions, in the best of the four configurations. Below that, Slice 1 does not start as specified.
- **Uncertainty is reported, and the rule for it is open** (OD-0003, interim option). Every configuration's recall@5 carries a 95% CI from a per-question bootstrap; every isolated contribution carries the paired bootstrap CI of the difference. The rewrite runs `REWRITE_RUNS` = 3 times per question and glossary arm (cache key with `|run=r|`), and the report shows the median and the min–max of recall@5 across runs. The gate verdict states the point value and the CI, and cites OD-0003 when the CI crosses 85%; "the glossary is justified" is reported as the paired CI, with the rule left to OD-0003.
- **One shot, no retuning on this set.** The measurement runs once on the real questions. Weights, stop words, the rewrite prompt and the glossary are not changed after reading the results and rerun on the same questions; a change needs a new question set.
- **The bench measures this rewriter, not the production path.** The rewrite is `claude-opus-5` with the prompt in `bench/src/rewrite.ts`; in production the rewriter is the consumer's agent (FR-0021). Language partitions, filters, restriction before ranking (FR-0035) and type and recency boosts (FR-0022) are not in the bench. A diagnostic row searches the raw question, with no rewrite and no API call, outside the gate.
- **Precision is measured and reported, but has no threshold.** It goes into the record so that future degradation is detectable by comparison, not as an approval condition.
- **Corpus, questions and judgments are not versioned in this repository** — `bench/corpus/`, `bench/questions.yaml` and `bench/judgments.yaml` contain real product content. They go in `.gitignore`. Committed: the code, the test fixtures in `tests/fixtures/bench-corpus/`, `report.md` (aggregates, question IDs, roles, input digests) and the gate's ADR. `report-detail.md` (question text, expected and retrieved documents) stays in `bench/output/`, not versioned. No person's name enters a versioned file.
- **The gate is an ADR** in `docs/decisions/adrs/`, status `proposed`, written through `kanon`; the aggregate report is its annex. Accepting it is the person's act. Nothing is written under `docs/superpowers/`, which is source history.
- **Canon IDs:** tests and commit messages cite canon IDs (`FR-nnnn`, `NFR-nnnn`, `CON-nnnn`, `OD-nnnn`); `CS-xxx` exist only in the spec and are never cited in code, tests, commit messages or documents the plan writes. A code comment exists only for a reason, a measurement (with origin and date, or `initial value, not measured; calibrate in <where>`), an external constraint or a non-local invariant, and may then carry the ID; it never paraphrases the requirement next to the ID.
- **`GRIMOIRE_BENCH_*` variables** are read only by the disposable bench, not by a role, so they do not join the configuration-surface constraint of Slice 0.
- **The report presents the four configurations side by side**, not just the best one (FR-0010).
- **Code language:** English, entirely — identifiers, files, configuration keys, messages, test names and the documents this slice writes (the ADR and its annex). The corpus and the questions are pt-BR content, and that is data, not a property of the code. The full convention is in the spec's "Language convention" section.

---

## File Structure

| File | Responsibility |
| --- | --- |
| `bench/README.md` | How-to: run the retrieval measurement |
| `bench/src/corpus.ts` | Tolerant markdown ingestion: identity, title, description, tags, body |
| `bench/src/provenance.ts` | sha256 of files, of the corpus manifest and of the rewrite prompt |
| `bench/src/questions.ts` | Schema and loading of the frozen questions and of their separate judgement |
| `bench/src/linguistics.ts` | Normalization, stemming and synonym dictionary — the entire linguistic variable |
| `bench/src/search-index.ts` | Construction of the FTS5 index in both variants and the query with BM25 |
| `bench/src/glossary.ts` | Derivation of the taxonomy from the corpus |
| `bench/src/rewrite.ts` | Query rewriting via the Claude API, with disk cache per repetition; glossary token count |
| `bench/src/metrics.ts` | Recall@k, precision@k, macro-average and the mean across rewrite repetitions |
| `bench/src/stats.ts` | Median, seeded bootstrap CI of a mean and paired bootstrap CI of a difference |
| `bench/src/runner.ts` | Cross of the four configurations, repetitions and the raw-question diagnostic |
| `bench/src/report.ts` | Generation of `report.md` (versionable) and `report-detail.md` (not versioned) |
| `bench/src/main.ts` | Measurement entry point |
| `tests/fixtures/bench-corpus/` | Two synthetic documents for the tests (versioned; never under `bench/corpus/`) |
| `bench/output/` | Reports and rewrite cache (not versioned) |
| `docs/decisions/adrs/NNNN-slice-0-5-retrieval-gate.md` | The gate as an ADR, with the report annexed beside it |

**Decomposition:** `linguistics.ts` concentrates everything the linguistic variable turns on and off, and `rewrite.ts` concentrates everything the glossary variable turns on and off. This separation is what makes the isolation of the two variables a property of the file structure, and not a promise of the implementer.

---

## Task 1: Isolated bench and corpus ingestion

Covers FR-0043 and the structural part of CS-014. The boundary rule that prevents `src/` and `bench/` from importing each other is what makes "what crosses is configuration, not code" verifiable by automation instead of discipline.

**Files:**
- Create: `bench/README.md`, `bench/src/corpus.ts`
- Create: `tests/fixtures/bench-corpus/` (two minimal synthetic documents, versioned, only for the tests). They live outside `bench/corpus/`: `loadCorpus` is recursive and `main.ts` reads `bench/corpus/` by default, so a fixture there would enter the real corpus.
- Modify: `.dependency-cruiser.cjs` (two rules), `tsconfig.json` (include `bench`), `package.json` (dependencies and script), `pnpm-lock.yaml`, `.gitignore`
- Test: `tests/unit/bench/corpus.test.ts`, `tests/integration/bench-isolated.test.ts`

**Interfaces:**
- Consumes: the container cycle and `pnpm boundaries` from Slice 0.
- Produces:
  - `export type BenchDocument = { identity: string; path: string; title: string; summary: string; type: string | null; tags: readonly string[]; entities: readonly string[]; audience: readonly string[]; body: string }`
  - `export function loadCorpus(root: string): Promise<BenchDocument[]>`
  - Command: `docker compose run --rm app pnpm bench`

- [ ] **Step 1: Declare the dependencies and the compilation scope**

In `package.json`, add to `dependencies`:

```json
    "@anthropic-ai/sdk": "^0.68.0",
    "better-sqlite3": "^11.7.0",
    "gray-matter": "^4.0.3",
    "natural": "^8.0.1",
    "yaml": "^2.6.1"
```

And to `devDependencies`:

```json
    "@types/better-sqlite3": "^7.6.12"
```

And the script:

```json
    "bench": "node dist/bench/src/main.js"
```

In `tsconfig.json`, add `"bench/**/*.ts"` to the `include` array.

In `.gitignore`, add:

```
bench/corpus/
bench/questions.yaml
bench/judgments.yaml
bench/output/
```

Install the dependencies, which updates `pnpm-lock.yaml`:

Run: `docker compose run --rm app pnpm install`
Expected: exit 0, and `pnpm-lock.yaml` lists the five dependencies and `@types/better-sqlite3`

- [ ] **Step 2: Write the bench isolation test**

The planted files carry the `__violation-` prefix, which the `.gitignore` of Slice 0 Task 5 ignores: a killed run that leaves one behind never reaches a commit.

`tests/integration/bench-isolated.test.ts`:

```ts
import { execFile } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it } from 'vitest';

const run = promisify(execFile);
const runBoundaries = () => run('pnpm', ['boundaries'], { cwd: process.cwd() });

const planted: string[] = [];

afterEach(() => {
  for (const path of planted.splice(0)) rmSync(path, { force: true });
});

describe('bench isolation (FR-0043)', () => {
  it('passes on the current tree', async () => {
    await expect(runBoundaries()).resolves.toBeDefined();
  });

  it('fails production code importing the bench', async () => {
    const path = 'src/__violation-bench.ts';
    writeFileSync(path, "import { loadCorpus } from '../bench/src/corpus.js';\nexport const use = loadCorpus;\n", 'utf8');
    planted.push(path);

    await expect(runBoundaries()).rejects.toMatchObject({ code: expect.any(Number) });
  });

  it('fails the bench importing production code', async () => {
    const path = 'bench/src/__violation-production.ts';
    writeFileSync(path, "import { createDb } from '../../src/db/postgres/connection.js';\nexport const use = createDb;\n", 'utf8');
    planted.push(path);

    await expect(runBoundaries()).rejects.toMatchObject({ code: expect.any(Number) });
  });
});
```

- [ ] **Step 3: Run and confirm it fails**

Run: `docker compose run --rm app pnpm vitest run tests/integration/bench-isolated.test.ts`
Expected: FAIL in the last two cases — `pnpm boundaries` still approves the violation, because the rules do not exist

- [ ] **Step 4: Write the bench boundary rules**

In `.dependency-cruiser.cjs`, add to the `forbidden` array:

```js
    {
      name: 'production-does-not-import-bench',
      comment:
        'FR-0043: the bench is disposable and is not maintained after the measurement. ' +
        'What crosses into Slice 1 are parameters, not code.',
      severity: 'error',
      from: { path: '^src/' },
      to: { path: '^bench/' },
    },
    {
      name: 'bench-does-not-import-production',
      comment:
        'FR-0043: the bench runs with no project registration, no publishable ' +
        'artifact and no read operations — hence without depending on the code that implements them.',
      severity: 'error',
      from: { path: '^bench/' },
      to: { path: '^src/' },
    },
```

And change the `depcruise` target in `package.json` to cover both directories:

```json
    "boundaries": "depcruise src bench --config .dependency-cruiser.cjs",
```

- [ ] **Step 5: Run and confirm it passes**

Run: `docker compose run --rm app pnpm vitest run tests/integration/bench-isolated.test.ts`
Expected: PASS — 3 tests

- [ ] **Step 6: Write the corpus ingestion test**

First create the two synthetic documents the tests consume. They imitate real product documentation: the content is pt-BR, the header keys are those of the canonical schema, in English. The only unaccented spelling of "emissão" is the identity, which is not indexed: the Task 3 test that searches `emissao` with the linguistic layer off depends on no other field carrying it.

`tests/fixtures/bench-corpus/emissao-de-nota.md`:

```markdown
---
identity: emissao-de-nota
type: guide
summary: Como emitir uma nota fiscal de serviço
tags: [nota-fiscal]
entities: [NotaFiscal, Prestador]
audience: [atendimento]
---

# Emissão de nota fiscal de serviço

Para emitir, acesse o menu de notas e informe o tomador do serviço.
```

`tests/fixtures/bench-corpus/sem-frontmatter.md`:

```markdown
# Cancelamento de nota fiscal

O cancelamento é permitido dentro do prazo previsto pelo município.
```

`tests/unit/bench/corpus.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { loadCorpus } from '../../../bench/src/corpus.js';

const FIXTURES = 'tests/fixtures/bench-corpus';

describe('loadCorpus', () => {
  it('reads metadata from the header block when there is one', async () => {
    const docs = await loadCorpus(FIXTURES);
    const invoice = docs.find((d) => d.identity === 'emissao-de-nota');

    expect(invoice).toMatchObject({
      title: 'Emissão de nota fiscal de serviço',
      summary: 'Como emitir uma nota fiscal de serviço',
      type: 'guide',
      tags: ['nota-fiscal'],
      entities: ['NotaFiscal', 'Prestador'],
      audience: ['atendimento'],
    });
  });

  it('derives identity from the path and title from the first heading when there is no block', async () => {
    const docs = await loadCorpus(FIXTURES);
    const cancellation = docs.find((d) => d.identity === 'sem-frontmatter');

    expect(cancellation?.title).toBe('Cancelamento de nota fiscal');
    expect(cancellation?.type).toBeNull();
    expect(cancellation?.tags).toEqual([]);
  });

  it('keeps the body without the header block', async () => {
    const docs = await loadCorpus(FIXTURES);
    const invoice = docs.find((d) => d.identity === 'emissao-de-nota');

    expect(invoice?.body).not.toContain('identity:');
    expect(invoice?.body).toContain('acesse o menu de notas');
  });

  it('finds the two documents in the fixture directory', async () => {
    expect(await loadCorpus(FIXTURES)).toHaveLength(2);
  });

  it('throws naming the directory when it does not exist', async () => {
    await expect(loadCorpus('tests/fixtures/nonexistent-corpus')).rejects.toThrow(/nonexistent-corpus/);
  });
});
```

- [ ] **Step 7: Run and confirm it fails**

Run: `docker compose run --rm app pnpm vitest run tests/unit/bench/corpus.test.ts`
Expected: FAIL — `Failed to resolve import "../../../bench/src/corpus.js"`

- [ ] **Step 8: Implement the ingestion**

`bench/src/corpus.ts`:

```ts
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
    const { data, content } = matter(raw);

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

  const seen = new Set<string>();
  for (const document of documents) {
    if (seen.has(document.identity)) {
      throw new Error(
        `duplicate identity in the corpus: "${document.identity}" (${document.path}). ` +
          'The correct-document set of each question cites identities; they must be unique.',
      );
    }

    seen.add(document.identity);
  }

  return documents;
}
```

- [ ] **Step 9: Run and confirm it passes**

Run: `docker compose run --rm app pnpm vitest run tests/unit/bench/corpus.test.ts`
Expected: PASS — 5 tests

- [ ] **Step 10: Write the bench README**

A how-to page only. The why lives in FR-0009 and FR-0043, and the page links to them instead of retelling them. The run command is the one Task 7 Step 2 executes; the inner fence uses `~~~` so that it does not close the plan's block.

`bench/README.md`:

```markdown
# How to run the retrieval measurement

The bench measures recall@5 of four search configurations on a real corpus
([FR-0009](../docs/requirements/functional.md), [FR-0043](../docs/requirements/functional.md)).
It is disposable and imports nothing from `src/`.

## Prerequisites

- An `ANTHROPIC_API_KEY`. A run makes 2 × 3 × (number of questions) rewrite
  calls, plus one token count for the glossary.
- A one-line description of the product's domain.

## 1. Put the corpus in place

Copy between 100 and 300 real product markdown documents into `bench/corpus/`.
The directory is not versioned. Do not use synthetic documents.

## 2. Get the questions written, then freeze them

1. Send `bench/questions.example.yaml` to someone who serves users. They write
   30 to 50 questions in `bench/questions.yaml` without consulting the
   documentation, and fill in `authorship`.
2. Freeze the file and record its digest:

   ~~~bash
   docker compose run --rm app sha256sum bench/questions.yaml
   ~~~

## 3. Get the correct documents judged

Send the frozen `bench/questions.yaml`, its digest and
`bench/judgments.example.yaml` to someone who knows the documentation. They fill
in `bench/judgments.yaml`, with the digest in `judgments.questions_sha256`. The
bench refuses judgments recorded against another version of the questions.

## 4. Run once

~~~bash
docker compose run --rm \
  -e ANTHROPIC_API_KEY \
  -e GRIMOIRE_BENCH_DOMAIN="<one line describing the product's domain>" \
  -e GRIMOIRE_BENCH_COMMIT="$(git rev-parse HEAD)" \
  app sh -c "pnpm build && pnpm bench"
~~~

Run it once on a question set. Do not change weights, stop words, the prompt or
the glossary and rerun on the same questions.

## Result

- `bench/output/report.md`: aggregates, intervals, question IDs and input
  digests. It can be versioned.
- `bench/output/report-detail.md`: question text, expected and retrieved
  documents. It stays out of version control.
- `bench/output/rewrites.json`: the rewrite cache. Its digest is in the report;
  deleting it changes the numbers of the next run.
```

- [ ] **Step 11: Run the full verification and commit**

Run: `docker compose run --rm app pnpm verify`
Expected: PASS

```bash
git add bench/README.md bench/src/corpus.ts tests/fixtures/bench-corpus .dependency-cruiser.cjs tsconfig.json package.json pnpm-lock.yaml .gitignore tests/unit/bench tests/integration/bench-isolated.test.ts
git commit -m "feat: isolated measurement bench and corpus ingestion

FR-0043."
```

---

## Task 2: Frozen reference questions and their separate judgement

Covers FR-0009 (questions part) and the authorship evidence requirement of CS-011, with the interim option of OD-0001: the questions are frozen first with a recorded sha256, and the correct documents are judged afterwards, in a separate file, by someone who knows the documentation. It comes early in the plan because it is the slice's only human dependency — starting with it keeps the measurement from being ready and then waiting.

**Files:**
- Create: `bench/src/provenance.ts`, `bench/src/questions.ts`, `bench/questions.example.yaml`, `bench/judgments.example.yaml`
- Test: `tests/unit/bench/provenance.test.ts`, `tests/unit/bench/questions.test.ts`

**Interfaces:**
- Consumes: `BenchDocument`, `loadCorpus` from `bench/src/corpus.js`.
- Produces:
  - `export function sha256(content: string | Uint8Array): string` — lowercase hex.
  - `export function fileDigest(path: string): Promise<string>`
  - `export function corpusManifestDigest(root: string, documents: readonly BenchDocument[]): Promise<string>` — sha256 over the sorted `identity sha256(file)` lines.
  - `export type ReferenceQuestion = { id: string; text: string; correctDocuments: readonly string[] }`
  - `export type QuestionSet = { authorship: { writtenBy: string; role: string; date: string; consultedDocumentation: boolean }; judgments: { judgedBy: string; role: string; date: string }; questionsDigest: string; questions: readonly ReferenceQuestion[] }`
  - `export function validateSet(input: { questions: unknown; judgments: unknown; questionsDigest: string }, corpus: readonly BenchDocument[]): QuestionSet` — throws with a specific message on each violation.
  - `export function loadQuestions(paths: { questions: string; judgments: string }, corpus: readonly BenchDocument[]): Promise<QuestionSet>`

- [ ] **Step 1: Write the example files**

`bench/questions.example.yaml`:

```yaml
# Copy to bench/questions.yaml and fill it in.
#
# Written by someone who serves users, without consulting the documentation
# (FR-0009). It holds no correct documents: those are judged afterwards, in
# bench/judgments.yaml, against this file once frozen (OD-0001).

authorship:
  written_by: Name of whoever wrote it
  role: Support analyst
  date: '2026-09-20'
  consulted_documentation: false

questions:
  - id: p001
    text: como faço pra cancelar uma nota que emiti errado
  - id: p002
    text: o cliente não recebeu o comprovante, o que eu falo pra ele
```

`bench/judgments.example.yaml`:

```yaml
# Copy to bench/judgments.yaml and fill it in, after bench/questions.yaml is frozen.
#
# Filled by someone who knows the documentation. questions_sha256 is the output
# of `sha256sum bench/questions.yaml` on the frozen file; the bench refuses
# judgments recorded against another version of the questions (OD-0001).

judgments:
  judged_by: Name of whoever judged
  role: Documentation author
  date: '2026-09-22'
  questions_sha256: <sha256 of the frozen bench/questions.yaml>

correct_documents:
  p001:
    - cancelamento-de-nota
  p002:
    - emissao-de-nota
    - reenvio-de-comprovante
```

- [ ] **Step 2: Write the provenance test**

`tests/unit/bench/provenance.test.ts`:

```ts
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadCorpus } from '../../../bench/src/corpus.js';
import { corpusManifestDigest } from '../../../bench/src/provenance.js';

async function digestOf(body: string): Promise<string> {
  const root = mkdtempSync(join(tmpdir(), 'grimoire-manifest-'));
  writeFileSync(join(root, 'emissao-de-nota.md'), `# Emissão de nota\n\n${body}\n`, 'utf8');

  return corpusManifestDigest(root, await loadCorpus(root));
}

describe('corpusManifestDigest', () => {
  it('does not depend on the directory the corpus sits in', async () => {
    const [first, second] = await Promise.all([digestOf('Acesse o menu de notas.'), digestOf('Acesse o menu de notas.')]);

    expect(first).toBe(second);
  });

  it('changes when the content of one document changes', async () => {
    const [before, after] = await Promise.all([digestOf('Acesse o menu de notas.'), digestOf('Acesse o menu fiscal.')]);

    expect(before).not.toBe(after);
  });
});
```

- [ ] **Step 3: Run and confirm it fails**

Run: `docker compose run --rm app pnpm vitest run tests/unit/bench/provenance.test.ts`
Expected: FAIL — `Failed to resolve import "../../../bench/src/provenance.js"`

- [ ] **Step 4: Implement the provenance digests**

`bench/src/provenance.ts`:

```ts
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { BenchDocument } from './corpus.js';

export function sha256(content: string | Uint8Array): string {
  return createHash('sha256').update(content).digest('hex');
}

export async function fileDigest(path: string): Promise<string> {
  return sha256(await readFile(path));
}

export async function corpusManifestDigest(
  root: string,
  documents: readonly BenchDocument[],
): Promise<string> {
  const lines: string[] = [];
  for (const document of documents) {
    lines.push(`${document.identity} ${await fileDigest(join(root, document.path))}`);
  }

  return sha256(lines.sort().join('\n'));
}
```

- [ ] **Step 5: Run and confirm it passes**

Run: `docker compose run --rm app pnpm vitest run tests/unit/bench/provenance.test.ts`
Expected: PASS — 2 tests

- [ ] **Step 6: Write the question set test**

`tests/unit/bench/questions.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { validateSet } from '../../../bench/src/questions.js';
import type { BenchDocument } from '../../../bench/src/corpus.js';

const corpus = ['a', 'b', 'c'].map(
  (identity): BenchDocument => ({
    identity,
    path: `${identity}.md`,
    title: identity,
    summary: '',
    type: null,
    tags: [],
    entities: [],
    audience: [],
    body: '',
  }),
);

const QUESTIONS_DIGEST = 'digest-of-the-frozen-questions';

const authorship = {
  written_by: 'Someone',
  role: 'Support analyst',
  date: '2026-09-20',
  consulted_documentation: false,
};

const judgments = {
  judged_by: 'Another person',
  role: 'Documentation author',
  date: '2026-09-22',
  questions_sha256: QUESTIONS_DIGEST,
};

type Question = { id: string; text: string };

const questions = (howMany: number): Question[] =>
  Array.from({ length: howMany }, (_, i) => ({
    id: `p${String(i + 1).padStart(3, '0')}`,
    text: `question ${i + 1}`,
  }));

const judgedAsA = (listing: readonly Question[]): Record<string, string[]> =>
  Object.fromEntries(listing.map((question) => [question.id, ['a']]));

const input = (
  listing: readonly Question[] = questions(30),
  overrides: {
    authorship?: typeof authorship;
    judgments?: typeof judgments;
    correctDocuments?: Record<string, string[]>;
  } = {},
) => ({
  questions: { authorship: overrides.authorship ?? authorship, questions: listing },
  judgments: {
    judgments: overrides.judgments ?? judgments,
    correct_documents: overrides.correctDocuments ?? judgedAsA(listing),
  },
  questionsDigest: QUESTIONS_DIGEST,
});

describe('validateSet', () => {
  it('accepts a well-formed set of 30 judged questions', () => {
    const set = validateSet(input(), corpus);

    expect(set.questions).toHaveLength(30);
    expect(set.questions[0]?.correctDocuments).toEqual(['a']);
    expect(set.authorship.role).toBe('Support analyst');
    expect(set.judgments.role).toBe('Documentation author');
  });

  it('rejects fewer than 30 questions', () => {
    expect(() => validateSet(input(questions(29)), corpus)).toThrow(/between 30 and 50/);
  });

  it('rejects more than 50 questions', () => {
    expect(() => validateSet(input(questions(51)), corpus)).toThrow(/between 30 and 50/);
  });

  it('rejects a question judged with an empty list of correct documents', () => {
    const listing = questions(30);
    const correctDocuments = { ...judgedAsA(listing), p001: [] };

    expect(() => validateSet(input(listing, { correctDocuments }), corpus)).toThrow(/p001.*no correct document/s);
  });

  it('rejects a question the judgement does not cover', () => {
    const listing = questions(30);
    const correctDocuments = judgedAsA(listing.slice(1));

    expect(() => validateSet(input(listing, { correctDocuments }), corpus)).toThrow(/p001.*no correct document/s);
  });

  it('rejects a correct document that does not exist in the corpus, naming the identity', () => {
    const listing = questions(30);
    const correctDocuments = { ...judgedAsA(listing), p001: ['nonexistent'] };

    expect(() => validateSet(input(listing, { correctDocuments }), corpus)).toThrow(/nonexistent/);
  });

  it('rejects a duplicate question identifier', () => {
    const listing = questions(30);
    listing[1] = { ...listing[1]!, id: 'p001' };

    expect(() => validateSet(input(listing), corpus)).toThrow(/duplicate question identifier: p001/);
  });

  it('rejects the set when the writer consulted the documentation (FR-0009)', () => {
    const consulted = { ...authorship, consulted_documentation: true };

    expect(() => validateSet(input(questions(30), { authorship: consulted }), corpus)).toThrow(
      /consulted the documentation/,
    );
  });

  it('rejects authorship with no declared role (FR-0009)', () => {
    const anonymous = { ...authorship, role: '' };

    expect(() => validateSet(input(questions(30), { authorship: anonymous }), corpus)).toThrow(/authorship\.role/);
  });

  it('rejects judgments recorded against another version of the questions (OD-0001)', () => {
    const stale = { ...judgments, questions_sha256: 'digest-of-an-earlier-version' };

    expect(() => validateSet(input(questions(30), { judgments: stale }), corpus)).toThrow(
      /another version of the questions/,
    );
  });

  it('rejects judgments with no declared role of the judge (OD-0001)', () => {
    const anonymous = { ...judgments, role: '' };

    expect(() => validateSet(input(questions(30), { judgments: anonymous }), corpus)).toThrow(/judgments\.role/);
  });
});
```

- [ ] **Step 7: Run and confirm it fails**

Run: `docker compose run --rm app pnpm vitest run tests/unit/bench/questions.test.ts`
Expected: FAIL — `Failed to resolve import "../../../bench/src/questions.js"`

- [ ] **Step 8: Implement the schemas and the validation**

`loadQuestions` hashes the bytes of `bench/questions.yaml`, so the digest it compares is the one `sha256sum` printed when the file was frozen.

`bench/src/questions.ts`:

```ts
import { readFile } from 'node:fs/promises';
import { parse } from 'yaml';
import { z } from 'zod';
import type { BenchDocument } from './corpus.js';
import { sha256 } from './provenance.js';

const QuestionsSchema = z.object({
  authorship: z.object({
    written_by: z.string().min(1, 'authorship.written_by is required'),
    role: z.string().min(1, 'authorship.role is required: it is the authorship evidence of FR-0009'),
    date: z.string().min(1),
    consulted_documentation: z.boolean(),
  }),
  questions: z.array(z.object({ id: z.string().min(1), text: z.string().min(1) })),
});

const JudgmentsSchema = z.object({
  judgments: z.object({
    judged_by: z.string().min(1, 'judgments.judged_by is required'),
    role: z.string().min(1, 'judgments.role is required'),
    date: z.string().min(1),
    questions_sha256: z.string().min(1),
  }),
  correct_documents: z.record(z.string(), z.array(z.string().min(1))),
});

export type ReferenceQuestion = {
  id: string;
  text: string;
  correctDocuments: readonly string[];
};

export type QuestionSet = {
  authorship: { writtenBy: string; role: string; date: string; consultedDocumentation: boolean };
  judgments: { judgedBy: string; role: string; date: string };
  questionsDigest: string;
  questions: readonly ReferenceQuestion[];
};

const MIN_QUESTIONS = 30;
const MAX_QUESTIONS = 50;

function judgedDocuments(
  questionId: string,
  judged: Readonly<Record<string, readonly string[]>>,
  identities: ReadonlySet<string>,
): readonly string[] {
  const documents = judged[questionId] ?? [];
  if (documents.length === 0) {
    throw new Error(
      `question ${questionId} has no correct document; FR-0009 requires a known set for every question`,
    );
  }

  for (const identity of documents) {
    if (!identities.has(identity)) {
      throw new Error(
        `question ${questionId} cites the document "${identity}", which does not exist in the corpus`,
      );
    }
  }

  return documents;
}

export function validateSet(
  input: { questions: unknown; judgments: unknown; questionsDigest: string },
  corpus: readonly BenchDocument[],
): QuestionSet {
  const written = QuestionsSchema.parse(input.questions);
  const judged = JudgmentsSchema.parse(input.judgments);

  if (written.authorship.consulted_documentation) {
    throw new Error(
      'authorship.consulted_documentation is true. Questions written with the documentation ' +
        'in sight cancel out the vocabulary divergence under test (FR-0009) and measure the wrong thing.',
    );
  }

  if (judged.judgments.questions_sha256 !== input.questionsDigest) {
    throw new Error(
      `the judgments were recorded against another version of the questions ` +
        `(questions_sha256 ${judged.judgments.questions_sha256}, questions file ${input.questionsDigest}). ` +
        'Freeze the questions, then judge them (OD-0001).',
    );
  }

  if (written.questions.length < MIN_QUESTIONS || written.questions.length > MAX_QUESTIONS) {
    throw new Error(
      `the set has ${written.questions.length} questions; ` +
        `FR-0009 requires between ${MIN_QUESTIONS} and ${MAX_QUESTIONS}`,
    );
  }

  const identities = new Set(corpus.map((document) => document.identity));
  const seenIds = new Set<string>();
  const questions: ReferenceQuestion[] = [];
  for (const question of written.questions) {
    if (seenIds.has(question.id)) {
      throw new Error(`duplicate question identifier: ${question.id}`);
    }

    seenIds.add(question.id);
    questions.push({
      id: question.id,
      text: question.text,
      correctDocuments: judgedDocuments(question.id, judged.correct_documents, identities),
    });
  }

  return {
    authorship: {
      writtenBy: written.authorship.written_by,
      role: written.authorship.role,
      date: written.authorship.date,
      consultedDocumentation: written.authorship.consulted_documentation,
    },
    judgments: {
      judgedBy: judged.judgments.judged_by,
      role: judged.judgments.role,
      date: judged.judgments.date,
    },
    questionsDigest: input.questionsDigest,
    questions,
  };
}

export async function loadQuestions(
  paths: { questions: string; judgments: string },
  corpus: readonly BenchDocument[],
): Promise<QuestionSet> {
  const questionsBytes = await readFile(paths.questions);
  const judgmentsText = await readFile(paths.judgments, 'utf8');

  return validateSet(
    {
      questions: parse(questionsBytes.toString('utf8')),
      judgments: parse(judgmentsText),
      questionsDigest: sha256(questionsBytes),
    },
    corpus,
  );
}
```

- [ ] **Step 9: Run and confirm it passes**

Run: `docker compose run --rm app pnpm vitest run tests/unit/bench/questions.test.ts`
Expected: PASS — 11 tests

- [ ] **Step 10: Get the real questions written and frozen**

This is the slice's first human dependency. Tick each box as it happens and write the date, the role and the digest next to it, here in the plan:

- [ ] Sent `bench/questions.example.yaml` and the "Get the questions written, then freeze them" section of `bench/README.md` to someone who serves users — date: <fill in>, role: <fill in>.
- [ ] Received `bench/questions.yaml` and froze it: `docker compose run --rm app sha256sum bench/questions.yaml` — digest: <fill in>.

- [ ] **Step 11: Get the correct documents judged**

The second human dependency, after Step 10 and before any run (OD-0001):

- [ ] Sent the frozen `bench/questions.yaml`, its digest and `bench/judgments.example.yaml` to someone who knows the documentation — date: <fill in>, role: <fill in>.
- [ ] Received `bench/judgments.yaml`, with `judgments.questions_sha256` equal to the digest of Step 10.

Until both arrive, Tasks 3 to 6 are developed against the fixture corpus and a synthetic set in `tests/`. **Task 7 cannot be run without the real questions and judgments** — a gate recorded with synthetic questions is worth nothing.

- [ ] **Step 12: Commit**

```bash
git add bench/src/provenance.ts bench/src/questions.ts bench/questions.example.yaml bench/judgments.example.yaml tests/unit/bench/provenance.test.ts tests/unit/bench/questions.test.ts
git commit -m "feat: frozen reference questions with a separate judgement

FR-0009 (questions), OD-0001 (interim option)."
```

---

## Task 3: FTS5 index with the two linguistic variants

Covers the linguistic variable of FR-0010 and anticipates the tuning of FR-0022 that Slice 1 will inherit as configuration.

**Files:**
- Create: `bench/src/linguistics.ts`, `bench/src/search-index.ts`
- Test: `tests/unit/bench/linguistics.test.ts`, `tests/integration/bench/search-index.test.ts`

**Interfaces:**
- Consumes: `BenchDocument` from `bench/src/corpus.js`.
- Produces:
  - `export type Linguistics = { stem: boolean; stripDiacritics: boolean; synonyms: ReadonlyMap<string, readonly string[]>; stopWords: ReadonlySet<string> }`
  - `export const LINGUISTICS_ON: Linguistics` and `export const LINGUISTICS_OFF: Linguistics`
  - `export function normalize(text: string, config: Linguistics): string`
  - `export function stemText(text: string): string`
  - `export function expandQuery(query: string, config: Linguistics): string` — returns an FTS5 MATCH expression
  - `export type BenchIndex = { search(query: string, limit: number): SearchResult[]; close(): void }` — `search` throws `QueryRejected` when FTS5 rejects the expression.
  - `export type SearchResult = { identity: string; score: number }`
  - `export class QueryRejected extends Error`
  - `export function buildIndex(documents: readonly BenchDocument[], config: Linguistics): BenchIndex`

- [ ] **Step 1: Write the linguistic layer test**

`tests/unit/bench/linguistics.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  expandQuery,
  LINGUISTICS_OFF,
  LINGUISTICS_ON,
  normalize,
  stemText,
} from '../../../bench/src/linguistics.js';

describe('normalize', () => {
  it('strips diacritics when on', () => {
    expect(normalize('emissão de nota', LINGUISTICS_ON)).toContain('emissao');
  });

  it('preserves diacritics when off', () => {
    expect(normalize('emissão de nota', LINGUISTICS_OFF)).toContain('emissão');
  });

  it('lowercases in any configuration', () => {
    expect(normalize('NOTA', LINGUISTICS_OFF)).toBe('nota');
  });
});

describe('stemText', () => {
  it('reduces singular and plural to the same stem', () => {
    expect(stemText('documentos')).toBe(stemText('documento'));
  });

  it('reduces conjugated verb forms to the same stem', () => {
    expect(stemText('cancelamos')).toBe(stemText('cancelar'));
  });

  it('preserves the number of words', () => {
    expect(stemText('emitir notas fiscais').split(' ')).toHaveLength(3);
  });
});

describe('expandQuery', () => {
  it('drops stop words when on', () => {
    const expression = expandQuery('como faço para emitir a nota', LINGUISTICS_ON);

    expect(expression).not.toContain('para');
    expect(expression).toContain('emitir');
  });

  it('adds the synonyms of a term to the query expression (FR-0022)', () => {
    const config = {
      ...LINGUISTICS_ON,
      synonyms: new Map([['nota', ['nfse', 'documento-fiscal']]]),
    };

    const expression = expandQuery('nota', config);

    expect(expression).toContain('nfse');
    expect(expression).toContain('documento-fiscal');
  });

  it('does not expand synonyms when the linguistic layer is off', () => {
    const config = {
      ...LINGUISTICS_OFF,
      synonyms: new Map([['nota', ['nfse']]]),
    };

    expect(expandQuery('nota', config)).not.toContain('nfse');
  });

  it('ignores double quotes in the query, so they never reach the FTS5 expression', () => {
    expect(expandQuery('nota "fiscal"', LINGUISTICS_ON)).toBe(expandQuery('nota fiscal', LINGUISTICS_ON));
  });

  it('returns an empty expression when there are only stop words', () => {
    expect(expandQuery('de a o', LINGUISTICS_ON)).toBe('');
  });
});
```

- [ ] **Step 2: Run and confirm it fails**

Run: `docker compose run --rm app pnpm vitest run tests/unit/bench/linguistics.test.ts`
Expected: FAIL — `Failed to resolve import "../../../bench/src/linguistics.js"`

- [ ] **Step 3: Implement the linguistic layer**

`bench/src/linguistics.ts`:

```ts
import natural from 'natural';

// The linguistic variable is the bundle {stem, stripDiacritics, stopWords, synonyms} (FR-0010);
// its parts are not measured separately.
export type Linguistics = {
  stem: boolean;
  stripDiacritics: boolean;
  synonyms: ReadonlyMap<string, readonly string[]>;
  stopWords: ReadonlySet<string>;
};

// Initial list, not measured: the bundle switches it on and off, its content is never varied.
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

    for (const synonym of config.synonyms.get(term) ?? []) {
      alternatives.add(literal(normalize(synonym, config)));
    }
  }

  return [...alternatives].join(' OR ');
}
```

- [ ] **Step 4: Run and confirm it passes**

Run: `docker compose run --rm app pnpm vitest run tests/unit/bench/linguistics.test.ts`
Expected: PASS — 11 tests

- [ ] **Step 5: Write the index test**

`tests/integration/bench/search-index.test.ts`:

```ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadCorpus, type BenchDocument } from '../../../bench/src/corpus.js';
import { buildIndex, type BenchIndex } from '../../../bench/src/search-index.js';
import { LINGUISTICS_OFF, LINGUISTICS_ON } from '../../../bench/src/linguistics.js';

describe('bench FTS5 index', () => {
  let corpus: BenchDocument[];
  let withLinguistics: BenchIndex;
  let withoutLinguistics: BenchIndex;
  let withSynonyms: BenchIndex;

  beforeAll(async () => {
    corpus = await loadCorpus('tests/fixtures/bench-corpus');
    withLinguistics = buildIndex(corpus, LINGUISTICS_ON);
    withoutLinguistics = buildIndex(corpus, LINGUISTICS_OFF);
    withSynonyms = buildIndex(corpus, {
      ...LINGUISTICS_ON,
      synonyms: new Map([
        ['comprovante', ['nota']],
        ['nota', ['nfse']],
      ]),
    });
  });

  afterAll(() => {
    withLinguistics.close();
    withoutLinguistics.close();
    withSynonyms.close();
  });

  it('finds a document by an exact term of the title', () => {
    const results = withLinguistics.search('emissão de nota fiscal', 5);

    expect(results[0]?.identity).toBe('emissao-de-nota');
  });

  it('returns a score, and the order is descending in relevance', () => {
    const results = withLinguistics.search('nota fiscal', 5);

    expect(results.length).toBeGreaterThan(0);
    for (let i = 1; i < results.length; i += 1) {
      expect(results[i - 1]!.score).toBeGreaterThanOrEqual(results[i]!.score);
    }
  });

  it('respects the result limit', () => {
    expect(withLinguistics.search('nota', 1)).toHaveLength(1);
  });

  it('with the layer on, an unaccented spelling finds the accented document', () => {
    expect(withLinguistics.search('emissao', 5).map((r) => r.identity)).toContain('emissao-de-nota');
  });

  it('with the layer off, an unaccented spelling does not find the accented document', () => {
    expect(withoutLinguistics.search('emissao', 5).map((r) => r.identity)).not.toContain('emissao-de-nota');
  });

  it('with the layer on, a morphological variation finds the document', () => {
    expect(withLinguistics.search('cancelamos', 5).map((r) => r.identity)).toContain('sem-frontmatter');
  });

  it('with the layer off, the same morphological variation finds nothing', () => {
    expect(withoutLinguistics.search('cancelamos', 5)).toEqual([]);
  });

  it('a query that reduces to stop words returns an empty list, not an error', () => {
    expect(withLinguistics.search('de a o', 5)).toEqual([]);
  });

  it('a dictionary entry expands the query at search time (FR-0022)', () => {
    expect(withSynonyms.search('comprovante', 5).map((r) => r.identity)).toContain('emissao-de-nota');
  });

  it('without the dictionary entry, the same query finds nothing', () => {
    expect(withLinguistics.search('comprovante', 5)).toEqual([]);
  });

  it('the index does not contain the synonym terms (FR-0022)', () => {
    expect(withSynonyms.search('nfse', 5)).toEqual([]);
  });
});
```

- [ ] **Step 6: Run and confirm it fails**

Run: `docker compose run --rm app pnpm vitest run tests/integration/bench/search-index.test.ts`
Expected: FAIL — `Failed to resolve import "../../../bench/src/search-index.js"`

- [ ] **Step 7: Implement the index**

An expression FTS5 rejects is not swallowed as an empty result: `search` throws `QueryRejected`, and the Task 6 runner lists every rejected query in the report. Every term reaches FTS5 as an escaped literal, so no rejection is expected; the list exists so that one would be visible instead of a silent zero. Any other SQLite error propagates and stops the run.

`bench/src/search-index.ts`:

```ts
import Database from 'better-sqlite3';
import type { BenchDocument } from './corpus.js';
import { expandQuery, normalize, stemText, type Linguistics } from './linguistics.js';

export type SearchResult = { identity: string; score: number };

export type BenchIndex = {
  search(query: string, limit: number): SearchResult[];
  close(): void;
};

export class QueryRejected extends Error {}

// Initial values, not measured; held fixed across the four configurations (FR-0010).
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
      if (expression === '') return [];

      try {
        return query.all(expression, limit);
      } catch (error) {
        if (error instanceof Database.SqliteError && error.message.startsWith('fts5:')) {
          throw new QueryRejected(`${error.message} — expression: ${expression}`);
        }

        throw error;
      }
    },
    close() {
      db.close();
    },
  };
}
```

- [ ] **Step 8: Run and confirm it passes**

Run: `docker compose run --rm app pnpm vitest run tests/integration/bench/search-index.test.ts`
Expected: PASS — 11 tests

- [ ] **Step 9: Commit**

```bash
git add bench/src/linguistics.ts bench/src/search-index.ts tests/unit/bench/linguistics.test.ts tests/integration/bench/search-index.test.ts
git commit -m "feat: FTS5 index with the two linguistic variants

FR-0010 (linguistic variable), anticipates FR-0022."
```

---

## Task 4: Corpus glossary and query rewriting step

Covers the glossary variable of FR-0010 and anticipates FR-0021.

**Experimental design decision, recorded because it is a deliberate translation:** the two glossary configurations run **the same rewriting step**, one with the glossary in context and one without. This isolates the glossary. The alternative — comparing "rewrite with glossary" against "search the raw question" — would conflate two changes in one variable, and the resulting number would not say which of them produced the effect. The choice goes into the report. Rewriting in both legs hides how much of the recall comes from the rewriter itself, so Task 6 adds a diagnostic row that searches the raw question, outside the gate.

**Repetitions and the cache key.** The rewrite is not deterministic, so each question is rewritten `REWRITE_RUNS` times per glossary arm (Task 6), and each repetition is a separate cache entry. The key is `${REWRITE_MODEL}|${arm}|${question.id}|run=${run}|${sha256(prompt)}`: the prompt digest covers the question text, the glossary and the prompt wording, so changing any of them misses the cache instead of reusing a stale rewrite.

**Files:**
- Create: `bench/src/glossary.ts`, `bench/src/rewrite.ts`
- Test: `tests/unit/bench/glossary.test.ts`, `tests/unit/bench/rewrite.test.ts`

**Interfaces:**
- Consumes: `BenchDocument` from `bench/src/corpus.js`; `ReferenceQuestion` from `bench/src/questions.js`; `sha256` from `bench/src/provenance.js`.
- Produces:
  - `export type Glossary = { domainDescription: string; types: ReadonlyArray<{ name: string; count: number }>; tags: ReadonlyArray<{ name: string; count: number }>; entities: readonly string[]; audiences: readonly string[]; languages: readonly string[] }`
  - `export function buildGlossary(documents: readonly BenchDocument[], domainDescription: string): Glossary`
  - `export function glossaryAsText(glossary: Glossary): string`
  - `export type Rewriter = { rewrite(question: ReferenceQuestion, glossary: Glossary | null, run: number): Promise<string> }`
  - `export type CallModel = (prompt: string) => Promise<string>`
  - `export function createRewriter(opts: { cachePath: string; callModel?: CallModel }): Rewriter` — without `callModel`, it uses the Claude API; the tests inject their own.
  - `export type CountTokens = (text: string) => Promise<number>`
  - `export function createTokenCounter(): CountTokens` — the token-counting endpoint of `REWRITE_MODEL`; used by `main.ts` to report the glossary's context cost (FR-0021).
  - `export const REWRITE_MODEL = 'claude-opus-5'`

- [ ] **Step 1: Write the glossary test**

`tests/unit/bench/glossary.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import type { BenchDocument } from '../../../bench/src/corpus.js';
import { buildGlossary, glossaryAsText } from '../../../bench/src/glossary.js';

const doc = (partial: Partial<BenchDocument> & { identity: string }): BenchDocument => ({
  path: `${partial.identity}.md`,
  title: `Title of ${partial.identity}`,
  summary: '',
  type: null,
  tags: [],
  entities: [],
  audience: [],
  body: '',
  ...partial,
});

const corpus = [
  doc({ identity: 'doc-alpha-001', type: 'guide', tags: ['invoice', 'issuing'], entities: ['Invoice'], audience: ['support'] }),
  doc({ identity: 'doc-beta-002', type: 'guide', tags: ['invoice'], entities: ['Invoice', 'ServiceProvider'], audience: ['support'] }),
  doc({ identity: 'doc-gamma-003', type: 'faq', tags: ['cancellation'], entities: [], audience: ['public'] }),
];

describe('buildGlossary', () => {
  it('counts the available types', () => {
    const glossary = buildGlossary(corpus, 'Issuing service invoices');

    expect(glossary.types).toEqual([
      { name: 'guide', count: 2 },
      { name: 'faq', count: 1 },
    ]);
  });

  it('counts the real tag vocabulary, in descending order', () => {
    const glossary = buildGlossary(corpus, 'x');

    expect(glossary.tags[0]).toEqual({ name: 'invoice', count: 2 });
    expect(glossary.tags.map((t) => t.name)).toContain('cancellation');
  });

  it('lists entities and audiences without repetition', () => {
    const glossary = buildGlossary(corpus, 'x');

    expect(glossary.entities).toEqual(['Invoice', 'ServiceProvider']);
    expect(glossary.audiences).toEqual(['public', 'support']);
  });

  it('lists no document at all — it is taxonomy, not an index (FR-0021)', () => {
    const text = glossaryAsText(buildGlossary(corpus, 'x'));

    for (const document of corpus) {
      expect(text).not.toContain(document.identity);
      expect(text).not.toContain(document.title);
    }
  });
});
```

- [ ] **Step 2: Run and confirm it fails**

Run: `docker compose run --rm app pnpm vitest run tests/unit/bench/glossary.test.ts`
Expected: FAIL — `Failed to resolve import "../../../bench/src/glossary.js"`

- [ ] **Step 3: Implement the glossary**

`bench/src/glossary.ts`:

```ts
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
```

- [ ] **Step 4: Run and confirm it passes**

Run: `docker compose run --rm app pnpm vitest run tests/unit/bench/glossary.test.ts`
Expected: PASS — 4 tests

The glossary's context cost is not asserted here: a three-document fixture says nothing about it. `main.ts` measures it on the real corpus with the token-counting endpoint and the report records it (FR-0021).

- [ ] **Step 5: Write the rewriter test**

The test exercises the cache and the contract, without spending calls to the Claude API — the real call is exercised when the measurement runs.

`tests/unit/bench/rewrite.test.ts`:

```ts
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { buildGlossary } from '../../../bench/src/glossary.js';
import { createRewriter, REWRITE_MODEL } from '../../../bench/src/rewrite.js';

const glossary = buildGlossary([], 'Issuing invoices');
const question = { id: 'p001', text: 'how do I cancel a wrong invoice', correctDocuments: ['a'] };

function tempPath(): string {
  return join(mkdtempSync(join(tmpdir(), 'grimoire-rewrite-')), 'rewrites.json');
}

function cachedKeys(cachePath: string): string[] {
  return Object.keys(JSON.parse(readFileSync(cachePath, 'utf8')) as Record<string, string>).sort();
}

describe('rewriter', () => {
  it('returns a cached rewrite without calling the model again', async () => {
    const cachePath = tempPath();
    await createRewriter({ cachePath, callModel: async () => 'invoice cancellation' }).rewrite(question, glossary, 0);
    const call = vi.fn();
    const rewriter = createRewriter({ cachePath, callModel: call });

    const rewritten = await rewriter.rewrite(question, glossary, 0);

    expect(rewritten).toBe('invoice cancellation');
    expect(call).not.toHaveBeenCalled();
  });

  it('uses distinct cache keys for the two glossary configurations', async () => {
    const cachePath = tempPath();
    const rewriter = createRewriter({ cachePath, callModel: async () => 'rewritten terms' });
    await rewriter.rewrite(question, glossary, 0);

    await rewriter.rewrite(question, null, 0);

    expect(cachedKeys(cachePath)).toEqual([
      expect.stringMatching(new RegExp(`^${REWRITE_MODEL}\\|with-glossary\\|p001\\|run=0\\|[0-9a-f]{64}$`)),
      expect.stringMatching(new RegExp(`^${REWRITE_MODEL}\\|without-glossary\\|p001\\|run=0\\|[0-9a-f]{64}$`)),
    ]);
  });

  it('keeps one rewrite per repetition', async () => {
    const call = vi.fn(async (_prompt: string) => 'rewritten terms');
    const rewriter = createRewriter({ cachePath: tempPath(), callModel: call });
    await rewriter.rewrite(question, glossary, 0);

    await rewriter.rewrite(question, glossary, 1);

    expect(call).toHaveBeenCalledTimes(2);
  });

  it('misses the cache when the question text changes', async () => {
    const cachePath = tempPath();
    await createRewriter({ cachePath, callModel: async () => 'old terms' }).rewrite(question, glossary, 0);
    const call = vi.fn(async (_prompt: string) => 'new terms');
    const rewriter = createRewriter({ cachePath, callModel: call });

    const rewritten = await rewriter.rewrite({ ...question, text: 'how do I cancel an invoice' }, glossary, 0);

    expect(rewritten).toBe('new terms');
    expect(call).toHaveBeenCalledTimes(1);
  });

  it('includes the glossary in the prompt when it is present', async () => {
    const call = vi.fn(async (_prompt: string) => 'x');
    const rewriter = createRewriter({ cachePath: tempPath(), callModel: call });

    await rewriter.rewrite(question, glossary, 0);

    expect(call.mock.calls[0]?.[0]).toContain('Issuing invoices');
  });

  it('does not include a glossary in the prompt when it is absent', async () => {
    const call = vi.fn(async (_prompt: string) => 'x');
    const rewriter = createRewriter({ cachePath: tempPath(), callModel: call });

    await rewriter.rewrite(question, null, 0);

    expect(call.mock.calls[0]?.[0]).not.toContain('Domain:');
  });

  it('propagates the model failure instead of returning an empty rewrite', async () => {
    const call = vi.fn(async () => { throw new Error('model refusal'); });
    const rewriter = createRewriter({ cachePath: tempPath(), callModel: call });

    await expect(rewriter.rewrite(question, glossary, 0)).rejects.toThrow(/model refusal/);
  });
});
```

- [ ] **Step 6: Run and confirm it fails**

Run: `docker compose run --rm app pnpm vitest run tests/unit/bench/rewrite.test.ts`
Expected: FAIL — `Failed to resolve import "../../../bench/src/rewrite.js"`

- [ ] **Step 7: Implement the rewriter**

`bench/src/rewrite.ts`:

```ts
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { glossaryAsText, type Glossary } from './glossary.js';
import { sha256 } from './provenance.js';
import type { ReferenceQuestion } from './questions.js';

// One model for the four configurations: a different model per arm would be a
// third factor in the FR-0010 crossing.
export const REWRITE_MODEL = 'claude-opus-5';

const RewriteSchema = z.object({
  terms: z.array(z.string()).min(1).describe('Search terms in the corpus vocabulary'),
});

export type CallModel = (prompt: string) => Promise<string>;

export type CountTokens = (text: string) => Promise<number>;

export type Rewriter = {
  rewrite(question: ReferenceQuestion, glossary: Glossary | null, run: number): Promise<string>;
};

function buildPrompt(question: ReferenceQuestion, glossary: Glossary | null): string {
  const parts = [
    'You are given a user question about a product and must produce the search',
    'terms that would best retrieve it from a documentation base by lexical',
    'search. The corpus is written in Brazilian Portuguese, so answer with',
    'Portuguese terms. Answer with the terms only.',
    '',
  ];

  if (glossary !== null) {
    parts.push(
      'Real vocabulary of the corpus:',
      glossaryAsText(glossary),
      '',
      'Use the vocabulary above when choosing the terms.',
      '',
    );
  }

  parts.push(`Question: ${question.text}`);
  return parts.join('\n');
}

function defaultCall(): CallModel {
  const client = new Anthropic();

  return async (prompt) => {
    const response = await client.messages.parse({
      model: REWRITE_MODEL,
      // Chosen, not measured: the answer is a short list of terms.
      max_tokens: 2048,
      messages: [{ role: 'user', content: prompt }],
      output_config: { format: zodOutputFormat(RewriteSchema) },
    });

    if (response.stop_reason === 'refusal') {
      // A rewrite lost in silence would be a missing data point and bias the measurement downwards.
      throw new Error(
        `the model refused the rewrite (category: ${response.stop_details?.category ?? 'unknown'})`,
      );
    }

    const parsed = response.parsed_output;
    if (parsed === null || parsed === undefined) {
      throw new Error('the model response could not be parsed against the rewrite schema');
    }

    return parsed.terms.join(' ');
  };
}

export function createTokenCounter(): CountTokens {
  const client = new Anthropic();

  return async (text) => {
    const counted = await client.messages.countTokens({
      model: REWRITE_MODEL,
      messages: [{ role: 'user', content: text }],
    });

    return counted.input_tokens;
  };
}

export function createRewriter(options: {
  cachePath: string;
  callModel?: CallModel;
}): Rewriter {
  const call = options.callModel ?? defaultCall();

  const cache: Record<string, string> = existsSync(options.cachePath)
    ? (JSON.parse(readFileSync(options.cachePath, 'utf8')) as Record<string, string>)
    : {};

  const persist = (): void => {
    mkdirSync(dirname(options.cachePath), { recursive: true });
    writeFileSync(options.cachePath, JSON.stringify(cache, null, 2), 'utf8');
  };

  return {
    async rewrite(question, glossary, run) {
      const prompt = buildPrompt(question, glossary);
      const arm = glossary === null ? 'without-glossary' : 'with-glossary';
      // No linguistic configuration in the key: both linguistic variants reuse
      // this rewrite, which is what isolates the two FR-0010 variables.
      const key = `${REWRITE_MODEL}|${arm}|${question.id}|run=${run}|${sha256(prompt)}`;

      const cached = cache[key];
      if (cached !== undefined) return cached;

      const rewritten = await call(prompt);
      cache[key] = rewritten;
      persist();

      return rewritten;
    },
  };
}
```

- [ ] **Step 8: Run and confirm it passes**

Run: `docker compose run --rm app pnpm vitest run tests/unit/bench/rewrite.test.ts`
Expected: PASS — 7 tests

- [ ] **Step 9: Commit**

```bash
git add bench/src/glossary.ts bench/src/rewrite.ts tests/unit/bench/glossary.test.ts tests/unit/bench/rewrite.test.ts
git commit -m "feat: corpus glossary and cached query rewriting per repetition

FR-0010 (glossary variable), anticipates FR-0021."
```

---

## Task 5: Recall and precision metrics, and their uncertainty

Covers FR-0009 (metrics part) and the statistics the interim option of OD-0003 needs. It is a separate task because an error here silently corrupts everything else, and it deserves a reviewer's gate of its own.

The intervals are percentile bootstrap over questions: the question set is the sample, so resampling questions is what the CI describes. The paired CI resamples the per-question differences, so each question is compared with itself across two configurations; an unpaired CI would add the between-question variance twice and hide a real difference. The random source is seeded, so the same inputs always give the same intervals and the report can record the seed.

**Files:**
- Create: `bench/src/stats.ts`, `bench/src/metrics.ts`
- Test: `tests/unit/bench/stats.test.ts`, `tests/unit/bench/metrics.test.ts`

**Interfaces:**
- Consumes: `SearchResult` from `bench/src/search-index.js`; `ReferenceQuestion` from `bench/src/questions.js`.
- Produces:
  - `export type Interval = { low: number; high: number }`
  - `export const BOOTSTRAP_RESAMPLES = 10_000`
  - `export function seededRandom(seed: number): () => number`
  - `export function mean(values: readonly number[]): number` — 0 for an empty list.
  - `export function median(values: readonly number[]): number` — throws on an empty list.
  - `export function bootstrapMeanCi(values: readonly number[], random: () => number, resamples?: number): Interval` — 95%.
  - `export function pairedBootstrapDeltaCi(a: readonly number[], b: readonly number[], random: () => number, resamples?: number): Interval` — 95% CI of `mean(a − b)`, paired by position.
  - `export const CUTOFFS = [5, 10] as const`
  - `export type QuestionScore = { id: string; recall: Record<5 | 10, number>; precision: Record<5 | 10, number> }`
  - `export type QuestionMetric = QuestionScore & { retrieved: readonly string[] }`
  - `export type AggregateMetric = { recall: Record<5 | 10, number>; precision: Record<5 | 10, number>; failedQuestions: readonly string[] }`
  - `export function measureQuestion(question: ReferenceQuestion, results: readonly SearchResult[]): QuestionMetric`
  - `export function meanAcrossRuns(runs: readonly (readonly QuestionScore[])[]): QuestionScore[]` — per question, the mean over the rewrite repetitions.
  - `export function aggregate(perQuestion: readonly QuestionScore[]): AggregateMetric`

- [ ] **Step 1: Write the statistics test**

`tests/unit/bench/stats.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { bootstrapMeanCi, median, pairedBootstrapDeltaCi, seededRandom } from '../../../bench/src/stats.js';

const halfOnes = (length: number): number[] => Array.from({ length }, (_, i) => (i % 2 === 0 ? 1 : 0));

describe('median', () => {
  it('is the middle value of an odd-length list', () => {
    expect(median([3, 1, 2])).toBe(2);
  });

  it('is the mean of the two middle values of an even-length list', () => {
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});

describe('bootstrapMeanCi', () => {
  it('collapses to the value when every question scores the same', () => {
    expect(bootstrapMeanCi([1, 1, 1, 1], seededRandom(1))).toEqual({ low: 1, high: 1 });
  });

  it('spans about ±15 p.p. around 50% for 40 binary questions', () => {
    const interval = bootstrapMeanCi(halfOnes(40), seededRandom(1));

    expect(interval.low).toBeLessThan(0.5);
    expect(interval.high).toBeGreaterThan(0.5);
    expect(interval.high - interval.low).toBeGreaterThan(0.2);
    expect(interval.high - interval.low).toBeLessThan(0.4);
  });

  it('gives the same interval for the same seed', () => {
    const values = halfOnes(40);

    const [first, second] = [bootstrapMeanCi(values, seededRandom(7)), bootstrapMeanCi(values, seededRandom(7))];

    expect(first).toEqual(second);
  });
});

describe('pairedBootstrapDeltaCi', () => {
  it('pairs by question: identical configurations give exactly zero, although each one varies', () => {
    const values = halfOnes(40);

    expect(pairedBootstrapDeltaCi(values, [...values], seededRandom(1))).toEqual({ low: 0, high: 0 });
  });
});
```

- [ ] **Step 2: Run and confirm it fails**

Run: `docker compose run --rm app pnpm vitest run tests/unit/bench/stats.test.ts`
Expected: FAIL — `Failed to resolve import "../../../bench/src/stats.js"`

- [ ] **Step 3: Implement the statistics**

`bench/src/stats.ts`:

```ts
export type Interval = { low: number; high: number };

export const BOOTSTRAP_RESAMPLES = 10_000;

// mulberry32: `Math.random` cannot be seeded, and the report must be reproducible.
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export function mean(values: readonly number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

export function median(values: readonly number[]): number {
  if (values.length === 0) throw new Error('the median of an empty list is undefined');

  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);

  return sorted.length % 2 === 1 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
}

function resampledMeans(values: readonly number[], random: () => number, resamples: number): number[] {
  const means: number[] = [];
  for (let resample = 0; resample < resamples; resample += 1) {
    let sum = 0;
    for (let draw = 0; draw < values.length; draw += 1) {
      sum += values[Math.floor(random() * values.length)]!;
    }

    means.push(sum / values.length);
  }

  return means.sort((a, b) => a - b);
}

const percentile = (sorted: readonly number[], fraction: number): number =>
  sorted[Math.round(fraction * (sorted.length - 1))]!;

export function bootstrapMeanCi(
  values: readonly number[],
  random: () => number,
  resamples = BOOTSTRAP_RESAMPLES,
): Interval {
  if (values.length === 0) throw new Error('cannot bootstrap an empty sample');

  const means = resampledMeans(values, random, resamples);

  return { low: percentile(means, 0.025), high: percentile(means, 0.975) };
}

export function pairedBootstrapDeltaCi(
  a: readonly number[],
  b: readonly number[],
  random: () => number,
  resamples = BOOTSTRAP_RESAMPLES,
): Interval {
  if (a.length !== b.length) throw new Error('paired samples must have the same length');

  return bootstrapMeanCi(
    a.map((value, index) => value - b[index]!),
    random,
    resamples,
  );
}
```

- [ ] **Step 4: Run and confirm it passes**

Run: `docker compose run --rm app pnpm vitest run tests/unit/bench/stats.test.ts`
Expected: PASS — 6 tests

- [ ] **Step 5: Write the metrics test**

`tests/unit/bench/metrics.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { aggregate, meanAcrossRuns, measureQuestion } from '../../../bench/src/metrics.js';

const results = (...identities: string[]) =>
  identities.map((identity, i) => ({ identity, score: 100 - i }));

describe('measureQuestion', () => {
  it('recall@5 is the fraction of correct documents among the first five', () => {
    const metric = measureQuestion(
      { id: 'p1', text: 'x', correctDocuments: ['a', 'b'] },
      results('z', 'a', 'y', 'x', 'w', 'b'),
    );

    // 'a' is in the first five; 'b' is in the sixth position.
    expect(metric.recall[5]).toBe(0.5);
    expect(metric.recall[10]).toBe(1);
  });

  it('precision@k has k as the denominator, not the number of results returned', () => {
    const metric = measureQuestion(
      { id: 'p1', text: 'x', correctDocuments: ['a'] },
      results('a', 'z'),
    );

    // One correct document within the five-cutoff: 1/5, and not 1/2.
    expect(metric.precision[5]).toBeCloseTo(0.2);
    expect(metric.precision[10]).toBeCloseTo(0.1);
  });

  it('an empty result produces zero recall and precision, not an error', () => {
    const metric = measureQuestion({ id: 'p1', text: 'x', correctDocuments: ['a'] }, []);

    expect(metric.recall[5]).toBe(0);
    expect(metric.precision[5]).toBe(0);
  });

  it('recall is 1 when every correct document appears within the cutoff', () => {
    const metric = measureQuestion(
      { id: 'p1', text: 'x', correctDocuments: ['a', 'b'] },
      results('a', 'b'),
    );

    expect(metric.recall[5]).toBe(1);
  });

  it('records the retrieved identifiers, in order', () => {
    const metric = measureQuestion(
      { id: 'p1', text: 'x', correctDocuments: ['a'] },
      results('b', 'a'),
    );

    expect(metric.retrieved).toEqual(['b', 'a']);
  });

  it('a duplicate in the result does not inflate recall', () => {
    const metric = measureQuestion(
      { id: 'p1', text: 'x', correctDocuments: ['a', 'b'] },
      results('a', 'a', 'a'),
    );

    expect(metric.recall[5]).toBe(0.5);
  });
});

describe('aggregate', () => {
  it('aggregates by mean across questions, not over question-document pairs (FR-0009)', () => {
    // The first question has 4 correct documents and hits half of them; the
    // second has 1 and misses. Mean across questions = 0.25. Mean over pairs
    // would be 0.4.
    const perQuestion = [
      measureQuestion({ id: 'p1', text: 'x', correctDocuments: ['a', 'b', 'c', 'd'] }, results('a', 'b')),
      measureQuestion({ id: 'p2', text: 'y', correctDocuments: ['e'] }, results('z')),
    ];

    expect(aggregate(perQuestion).recall[5]).toBeCloseTo(0.25);
  });

  it('lists by name the questions with recall@5 of zero', () => {
    const perQuestion = [
      measureQuestion({ id: 'p1', text: 'x', correctDocuments: ['a'] }, results('a')),
      measureQuestion({ id: 'p2', text: 'y', correctDocuments: ['b'] }, results('z')),
    ];

    expect(aggregate(perQuestion).failedQuestions).toEqual(['p2']);
  });

  it('aggregates an empty set as zero, without dividing by zero', () => {
    expect(aggregate([]).recall[5]).toBe(0);
  });
});

describe('meanAcrossRuns', () => {
  it('averages each question over the rewrite repetitions', () => {
    const question = { id: 'p1', text: 'x', correctDocuments: ['a'] };
    const runs = [[measureQuestion(question, results('a'))], [measureQuestion(question, results('z'))]];

    const [averaged] = meanAcrossRuns(runs);

    expect(averaged?.recall[5]).toBe(0.5);
  });

  it('refuses repetitions that do not list the same questions in the same order', () => {
    const runs = [
      [measureQuestion({ id: 'p1', text: 'x', correctDocuments: ['a'] }, results('a'))],
      [measureQuestion({ id: 'p2', text: 'y', correctDocuments: ['a'] }, results('a'))],
    ];

    expect(() => meanAcrossRuns(runs)).toThrow(/p2/);
  });
});
```

- [ ] **Step 6: Run and confirm it fails**

Run: `docker compose run --rm app pnpm vitest run tests/unit/bench/metrics.test.ts`
Expected: FAIL — `Failed to resolve import "../../../bench/src/metrics.js"`

- [ ] **Step 7: Implement the metrics**

`bench/src/metrics.ts`:

```ts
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
```

- [ ] **Step 8: Run and confirm it passes**

Run: `docker compose run --rm app pnpm vitest run tests/unit/bench/metrics.test.ts`
Expected: PASS — 11 tests

- [ ] **Step 9: Commit**

```bash
git add bench/src/stats.ts bench/src/metrics.ts tests/unit/bench/stats.test.ts tests/unit/bench/metrics.test.ts
git commit -m "feat: recall@k and precision@k with macro-average and bootstrap intervals

FR-0009 (metrics), OD-0003 (interim option)."
```

---

## Task 6: Runner for the four configurations and comparative report

Covers FR-0010 and CS-012, with the interim options of OD-0002 (no synonym dictionary: the linguistic arm runs with the empty map of `LINGUISTICS_ON`, and the report says so) and OD-0003 (intervals reported; the verdict states the CI and cites OD-0003 when it crosses 85%).

How the numbers are built:

- **Repetitions.** Each glossary arm is rewritten `REWRITE_RUNS` = 3 times. Per question, recall and precision are averaged over the repetitions (`meanAcrossRuns`); the configuration's value and its CI come from those averages, and the per-repetition aggregates give the median and min–max shown next to it.
- **Raw-question diagnostic.** Two extra rows search the question text as written, with the linguistic layer on and off: no rewrite, no API call, outside the gate. They show how much of the recall comes from the rewriter.
- **No silent fallback.** Each configuration searches the rewrites of its own arm, carried with their question, so there is no lookup that could fall back to the raw text. A query FTS5 rejects counts as an empty result and is listed by configuration, repetition and question ID.
- **Two reports.** `report.md` carries aggregates, intervals, question IDs, roles and the sha256 of every input (questions, judgments, corpus manifest, rewrite cache) plus the bench commit; it can be versioned. `report-detail.md` carries question text and expected and retrieved documents; it stays in `bench/output/`. No person's name enters either.
- **The commit comes from the host** (`GRIMOIRE_BENCH_COMMIT="$(git rev-parse HEAD)"`), so the bench needs no git inside the container.

**Files:**
- Create: `bench/src/runner.ts`, `bench/src/report.ts`, `bench/src/main.ts`
- Test: `tests/integration/bench/runner.test.ts`, `tests/unit/bench/report.test.ts`

**Interfaces:**
- Consumes: `loadCorpus`, `loadQuestions`, `buildIndex`, `QueryRejected`, `LINGUISTICS_ON`, `LINGUISTICS_OFF`, `buildGlossary`, `glossaryAsText`, `createRewriter`, `createTokenCounter`, `REWRITE_MODEL`, `CUTOFFS`, `measureQuestion`, `meanAcrossRuns`, `aggregate`, `median`, `bootstrapMeanCi`, `pairedBootstrapDeltaCi`, `seededRandom`, `BOOTSTRAP_RESAMPLES`, `fileDigest`, `corpusManifestDigest`.
- Produces:
  - `export const REWRITE_RUNS = 3`
  - `export type ConfigurationName = 'glossary+linguistics' | 'glossary' | 'linguistics' | 'none'`
  - `export type ConfigurationResult = { name: ConfigurationName; withGlossary: boolean; withLinguistics: boolean; runs: readonly (readonly QuestionMetric[])[]; perQuestion: readonly QuestionScore[]; aggregate: AggregateMetric }`
  - `export type RawQuestionResult = { withLinguistics: boolean; perQuestion: readonly QuestionMetric[]; aggregate: AggregateMetric }`
  - `export type RejectedQuery = { configuration: string; run: number | null; questionId: string; reason: string }`
  - `export type Measurement = { configurations: readonly ConfigurationResult[]; rawQuestion: readonly RawQuestionResult[]; rejectedQueries: readonly RejectedQuery[] }`
  - `export function runMeasurement(opts: { corpus: readonly BenchDocument[]; questionSet: QuestionSet; rewriter: Rewriter; glossary: Glossary; runs: number }): Promise<Measurement>`
  - `export const RECALL_5_GATE = 0.85`
  - `export type Provenance = { commit: string; judgmentsDigest: string; corpusDigest: string; rewritesDigest: string }`
  - `export type ReportOptions = { measurement: Measurement; questionSet: QuestionSet; corpusSize: number; model: string; glossaryTokens: number; provenance: Provenance; generatedAt: Date }`
  - `export function gateVerdict(point: number, interval: Interval): string`
  - `export function buildReport(options: ReportOptions): string` — the content of `report.md`.
  - `export function buildDetailReport(options: { measurement: Measurement; questionSet: QuestionSet }): string` — the content of `report-detail.md`.

- [ ] **Step 1: Write the runner test**

`tests/integration/bench/runner.test.ts`:

```ts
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
```

- [ ] **Step 2: Write the gate verdict test**

`tests/unit/bench/report.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { gateVerdict } from '../../../bench/src/report.js';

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
});
```

- [ ] **Step 3: Run and confirm they fail**

Run: `docker compose run --rm app pnpm vitest run tests/integration/bench/runner.test.ts tests/unit/bench/report.test.ts`
Expected: FAIL — `Failed to resolve import "../../../bench/src/runner.js"` and `Failed to resolve import "../../../bench/src/report.js"`

- [ ] **Step 4: Implement the runner**

`bench/src/runner.ts`:

```ts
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
import { buildIndex, QueryRejected, type BenchIndex, type SearchResult } from './search-index.js';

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

    rejected.push({ ...where, questionId: planned.question.id, reason: error.message });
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
```

- [ ] **Step 5: Implement the report**

Each section is its own function, so that `buildReport` reads as the table of contents of the report. Every interval uses a fresh `seededRandom(BOOTSTRAP_SEED)`, so an interval does not depend on how many were computed before it.

`bench/src/report.ts`:

```ts
import type { BenchDocument } from './corpus.js';
import type { ConfigurationResult, ConfigurationName } from './runner.js';
import type { QuestionSet } from './questions.js';

export const RECALL_5_GATE = 0.85;

const pct = (value: number): string => `${(value * 100).toFixed(1)}%`;

function byName(
  results: readonly ConfigurationResult[],
  name: ConfigurationName,
): ConfigurationResult | undefined {
  return results.find((result) => result.name === name);
}

export function buildReport(options: {
  results: readonly ConfigurationResult[];
  questionSet: QuestionSet;
  corpus: readonly BenchDocument[];
  model: string;
  generatedAt: Date;
}): string {
  const { results, questionSet, corpus, model, generatedAt } = options;

  const best = [...results].sort((a, b) => b.aggregate.recall[5] - a.aggregate.recall[5])[0];
  const passed = (best?.aggregate.recall[5] ?? 0) >= RECALL_5_GATE;

  const lines: string[] = [
    '# Retrieval measurement — Slice 0.5',
    '',
    `**Generated at:** ${generatedAt.toISOString()}`,
    `**Corpus:** ${corpus.length} documents`,
    `**Questions:** ${questionSet.questions.length}, written by ${questionSet.authorship.writtenBy} (${questionSet.authorship.role}) on ${questionSet.authorship.date}`,
    `**Consulted the documentation while writing:** ${questionSet.authorship.consultedDocumentation ? 'yes' : 'no'}`,
    `**Model of the rewrite step:** ${model}, constant across the four configurations`,
    '',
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
    'Rewrites are computed once per glossary arm and **reused** across both',
    'linguistic variants. `claude-opus-5` runs with adaptive reasoning and',
    'rejects sampling parameters, so there is no determinism to invoke; the',
    'rewrite cache is part of the result of this measurement.',
    '',
    '## The four configurations, side by side',
    '',
    '| Configuration | Glossary | Linguistics | recall@5 | recall@10 | precision@5 | precision@10 |',
    '| --- | --- | --- | --- | --- | --- | --- |',
  ];

  for (const result of results) {
    lines.push(
      `| ${result.name} | ${result.withGlossary ? 'yes' : 'no'} | ${result.withLinguistics ? 'yes' : 'no'} | ` +
        `${pct(result.aggregate.recall[5])} | ${pct(result.aggregate.recall[10])} | ` +
        `${pct(result.aggregate.precision[5])} | ${pct(result.aggregate.precision[10])} |`,
    );
  }

  const base = byName(results, 'none');
  const glossaryOnly = byName(results, 'glossary');
  const linguisticsOnly = byName(results, 'linguistics');
  const both = byName(results, 'glossary+linguistics');

  const delta = (a: ConfigurationResult | undefined, b: ConfigurationResult | undefined): string =>
    a === undefined || b === undefined
      ? '—'
      : `${((a.aggregate.recall[5] - b.aggregate.recall[5]) * 100).toFixed(1)} p.p.`;

  lines.push(
    '',
    '## Isolated contribution of each variable',
    '',
    'In percentage points of recall@5.',
    '',
    '| Variable | Over the "none" baseline | Over the other variable already on |',
    '| --- | --- | --- |',
    `| Glossary | ${delta(glossaryOnly, base)} | ${delta(both, linguisticsOnly)} |`,
    `| Linguistics | ${delta(linguisticsOnly, base)} | ${delta(both, glossaryOnly)} |`,
    '',
    'If the glossary row shows no gain, FR-0021 loses its justification and is',
    'reassessed before implementation, instead of being built out of inertia.',
    '',
    '## Decision gate',
    '',
    `**Best configuration:** ${best?.name ?? '—'}, with recall@5 of ${pct(best?.aggregate.recall[5] ?? 0)}.`,
    `**Gate (recall@5 ≥ 85%):** ${passed ? 'MET' : 'NOT MET'}.`,
    '',
    passed
      ? 'Slice 1 may start as specified. The winning tuning is the starting point of the default tuning.'
      : 'Slice 1 does **not** start as specified. The hybrid retrieval discussion comes first, and the spec is revised. The read-operation contract does not change in that case.',
    '',
    'Precision is measured and reported above, but **has no threshold** — what',
    'consumes the result is an agent that reads the first items and discards',
    'what does not serve. It goes into the record so that future degradation is',
    'detectable by comparison.',
    '',
    '## Questions that failed, per configuration',
    '',
    'Recall@5 equal to zero. The most useful list in this report: it shows what',
    'kind of vocabulary divergence survives the mitigations.',
    '',
  );

  for (const result of results) {
    const failures = result.aggregate.failedQuestions;
    lines.push(`### ${result.name}`, '');
    if (failures.length === 0) {
      lines.push('No question with recall@5 of zero.', '');
    } else {
      for (const id of failures) {
        const question = questionSet.questions.find((q) => q.id === id);
        const metric = result.perQuestion.find((m) => m.id === id);
        lines.push(
          `- **${id}** — "${question?.text ?? ''}"`,
          `  - expected: ${question?.correctDocuments.join(', ') ?? ''}`,
          `  - retrieved: ${metric?.retrieved.slice(0, 5).join(', ') || '(empty)'}`,
        );
      }
      lines.push('');
    }
  }

  lines.push('## Per-question values, in the best configuration', '', '| Question | recall@5 | recall@10 | precision@5 |', '| --- | --- | --- | --- |');

  for (const metric of best?.perQuestion ?? []) {
    lines.push(
      `| ${metric.id} | ${pct(metric.recall[5])} | ${pct(metric.recall[10])} | ${pct(metric.precision[5])} |`,
    );
  }

  return `${lines.join('\n')}\n`;
}
```

- [ ] **Step 5: Implement the entry point**

`bench/src/main.ts`:

```ts
import { mkdirSync, writeFileSync } from 'node:fs';
import { loadCorpus } from './corpus.js';
import { runMeasurement } from './runner.js';
import { loadQuestions } from './questions.js';
import { createRewriter, REWRITE_MODEL } from './rewrite.js';
import { buildReport } from './report.js';

const corpusRoot = process.env.GRIMOIRE_BENCH_CORPUS ?? 'bench/corpus';
const questionsPath = process.env.GRIMOIRE_BENCH_QUESTIONS ?? 'bench/questions.yaml';
const domainDescription = process.env.GRIMOIRE_BENCH_DOMAIN;

if (domainDescription === undefined || domainDescription === '') {
  throw new Error(
    'GRIMOIRE_BENCH_DOMAIN is required: a single line describing the domain, which goes into the glossary',
  );
}

const corpus = await loadCorpus(corpusRoot);
if (corpus.length < 100 || corpus.length > 300) {
  throw new Error(
    `the corpus has ${corpus.length} documents; FR-0009 requires between 100 and 300 real documents`,
  );
}

const questionSet = await loadQuestions(questionsPath, corpus);

const results = await runMeasurement({
  corpus,
  questionSet,
  rewriter: createRewriter({ cachePath: 'bench/output/rewrites.json' }),
  domainDescription,
});

const report = buildReport({
  results,
  questionSet,
  corpus,
  model: REWRITE_MODEL,
  generatedAt: new Date(),
});

mkdirSync('bench/output', { recursive: true });
writeFileSync('bench/output/report.md', report, 'utf8');

process.stdout.write(report);
```

- [ ] **Step 6: Run and confirm it passes**

Run: `docker compose run --rm app pnpm vitest run tests/integration/bench/runner.test.ts`
Expected: PASS — 5 tests

- [ ] **Step 7: Run the full verification and commit**

Run: `docker compose run --rm app pnpm verify`
Expected: PASS

```bash
git add bench/src/runner.ts bench/src/report.ts bench/src/main.ts tests/integration/bench/runner.test.ts
git commit -m "feat: runner for the four configurations and comparative report

FR-0010, CS-012."
```

---

## Task 7: Running the measurement and the dated gate record

Covers FR-0011, CS-011 and CS-013. **It cannot be run without the real corpus and the real question set** — a gate recorded with synthetic data satisfies none of the three criteria.

**Status (2026-12-02):** this task no longer blocks Slice 1. FR-0011, as amended, and ADR 0003 make the measurement informational, run when the person decides (OD-0016, TD-0001). The ADR written in Step 4 is then the record of that later run, not a prerequisite.

**Files:**
- Create: `docs/decisions/adrs/NNNN-slice-0-5-retrieval-gate.md` — the gate as an ADR; `NNNN` is the next free ADR number (`0002` after Slice 0's ADR)
- Create: `docs/decisions/adrs/NNNN-slice-0-5-retrieval-gate/report.md` (versioned copy of the aggregate report, annexed to the ADR)
- Modify: `bench/README.md` (status of the human dependency)

**Interfaces:**
- Consumes: everything from Tasks 1 to 6, plus the real corpus in `bench/corpus/` and `bench/questions.yaml`.
- Produces: the record that is an execution prerequisite of Slice 1, and the configuration values that cross over into it.

- [ ] **Step 1: Check the data prerequisites**

Run:
```bash
docker compose run --rm app sh -c "ls bench/corpus/**/*.md | wc -l && test -f bench/questions.yaml && echo 'questions present'"
```
Expected: count between 100 and 300, and `questions present`. If either is missing, **stop here**: the spec explicitly accepts that the schedule slips, and does not accept replacing the corpus with a synthetic one nor the authorship of the questions.

- [ ] **Step 2: Run the measurement**

Run:
```bash
docker compose run --rm \
  -e ANTHROPIC_API_KEY \
  -e GRIMOIRE_BENCH_DOMAIN="<one line describing the product's domain>" \
  app sh -c "pnpm build && pnpm bench"
```
Expected: `bench/output/report.md` generated, with the four configurations, the isolated contribution table, the gate verdict and the list, by name, of the questions that failed.

- [ ] **Step 3: Version the aggregate report**

The corpus and the questions are not versioned, but the report is — it is the spec's artifact.

Run: `mkdir -p docs/decisions/adrs/NNNN-slice-0-5-retrieval-gate && cp bench/output/report.md docs/decisions/adrs/NNNN-slice-0-5-retrieval-gate/report.md` (with `NNNN` replaced by the number from Files)

- [ ] **Step 4: Write the gate as an ADR**

The gate is a choice among alternatives — the four configurations, or not starting Slice 1 as specified — recorded with a date and numbers (FR-0011), so it is an ADR. Write it through `kanon` as `docs/decisions/adrs/NNNN-slice-0-5-retrieval-gate.md`, status `proposed` (accepting it is the person's act), filling in each `<fill in>` from the report:

```markdown
---
status: proposed
date: <run date>
scope: [src/artifact/tuning.ts, src/artifact/glossary.ts]
related: [FR-0009, FR-0010, FR-0011, FR-0021, FR-0022, FR-0043]
revisit-when: the mean recall@5 of the chosen configuration, measured again on the production corpus, falls below 85%
---

# NNNN — <winning configuration> is the starting point of the default search tuning

## Context and problem

FR-0011 gates the read path on a measured retrieval thesis: recall@5 (`recall@k`
with k = 5) ≥ 85%, macro-averaged across questions, in the best of the four
configurations. Precision is measured and reported with no threshold.

The source survey fixes the trigger at "retrieval accuracy < 85%" without
defining the metric. The spec translates "accuracy" as recall@5, because the
consumer is an agent that reads the first items and discards what does not
help: an irrelevant result among the first five costs a few tokens, while a
correct document missing from the first five costs the whole answer.

Questions written by <name>, <user-support role>, on <date>, without looking
at the documentation. Total: <n> questions, over a real corpus of <n>
documents. Full report: [report.md](NNNN-slice-0-5-retrieval-gate/report.md).

## Decision drivers

- Mean recall@5 of the configuration (dominant: it is the gate).
- Isolated contribution of each mitigation layer, so that a layer that does not pay for itself does not cross over.

## Considered options

| Configuration | recall@5 | recall@10 | precision@5 | precision@10 |
| --- | --- | --- | --- | --- |
| glossary+linguistics | <fill in> | <fill in> | <fill in> | <fill in> |
| glossary | <fill in> | <fill in> | <fill in> | <fill in> |
| linguistics | <fill in> | <fill in> | <fill in> | <fill in> |
| none | <fill in> | <fill in> | <fill in> | <fill in> |

Isolated contribution of the glossary: <fill in> p.p. of recall@5.
Isolated contribution of the linguistic layer: <fill in> p.p. of recall@5.

Below the gate in every configuration, the option is not to start Slice 1 as
specified.

## Decision

Chosen: "<winning configuration>", because its recall@5 is <fill in>.
Gate: <MET | NOT MET>.

## Consequences

- <Gate met: Slice 1 starts as specified, and the winning tuning is the starting point of the default tuning. | Gate not met: Slice 1 does not start as specified; the hybrid retrieval discussion comes first and the spec is revised.>
- Precision was measured and reported, with **no threshold applied**: it is here so that a future degradation is detectable by comparison, not as a pass condition.

### Parameters carried over to Slice 1

FR-0043: what crosses over is not the code, it is the parameters.

| Parameter | Measured value | Where it goes in Slice 1 |
| --- | --- | --- |
| Diacritic removal (`stripDiacritics`) | <on \| off> | per-language search tuning (FR-0022) |
| Morphological stemming (`stem`) | <on \| off> | parallel index column (FR-0022) |
| Synonym dictionary (`synonyms`) | <content, or empty> | expanded at query time, not in the index (CS-053) |
| Stop word list (`stopWords`) | <the list used> | per-language search tuning (FR-0022) |
| BM25 field weights (`WEIGHTS`) | <the weights used> | per-language search tuning (FR-0022) |
| Glossary shape | <the fields kept in the glossary> | taxonomy glossary (FR-0021) |
| Is the glossary justified? | <yes \| no, based on the isolated contribution> | if not, FR-0021 is re-evaluated before implementing |

## Confirmation

The numbers above come from `bench/output/report.md` on the real corpus and
questions (CS-011, CS-013). Slice 1 confirms them on the production code
through the measurements of FR-0042.
```

Expected: kanon reports the ADR number, every `related` ID resolved, and no `<fill in>` left.

- [ ] **Step 5: Update the status of the human dependency**

In `bench/README.md`, mark the status table as completed, with the date the set arrived.

- [ ] **Step 6: Commit**

```bash
git add docs/decisions/adrs bench/README.md
git commit -m "docs: dated record of the Slice 0.5 retrieval gate

FR-0011, CS-011, CS-013. Execution prerequisite of Slice 1."
```

- [ ] **Step 7: If the gate was not met, stop and revise the spec**

Do not proceed to Slice 1. Per FR-0011 and the alternative flow of Scenario 7: the discussion of hybrid retrieval comes **first**, and the spec is revised — not worked around. Use the list, by name, of the questions that failed as input: it shows what kind of vocabulary divergence survived the mitigations, and it is what guides the revision.

Record in the ADR's Consequences what the revision will discuss, and note that the contract of the read operations **does not change** in that case — retrieval sits behind a named operation precisely so that swapping the internal mechanism is cheap.

---

## Spec coverage in this slice

| Requirement | Where | Criteria covered |
| --- | --- | --- |
| FR-0009 measurement on a real corpus | Task 2 (questions and authorship), Task 5 (metrics), Task 7 (run) | CS-011 |
| FR-0010 isolation of the two variables | Task 3 (linguistics), Task 4 (glossary), Task 6 (cross and report) | CS-012 |
| FR-0011 recorded decision gate | Task 7 | CS-013 |
| FR-0043 disposable execution vehicle | Task 1 (checked isolation), Task 7 (parameters that cross over) | CS-014 |

**Deliberate anticipations, with the cost accepted in FR-0043:** `linguistics.ts` anticipates FR-0022 and CS-053; `glossary.ts` anticipates FR-0021 and CS-025. The work is redone in Slice 1 on the production code. That is what keeps this slice cheap and free of a circular dependency with Slice 1.

**Exit gate:** `docker compose run --rm app pnpm verify` green, `bench/output/report.md` generated on the real corpus and questions, and the decision record filled in and committed.
