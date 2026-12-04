# How to run the retrieval measurement

This guide runs the bench that measures recall@5 of four search configurations
on a real corpus ([`FR-0009`](../docs/requirements/functional.md#retrieval-measurement),
[`FR-0043`](../docs/requirements/functional.md#retrieval-measurement)). The bench
is disposable: it imports nothing from `src/` and is not kept after the
measurement.

The measurement blocks nothing. The read path starts with search tuning that has
not been measured, and this run is what measures it
([ADR 0003](../docs/decisions/adrs/0003-read-path-starts-with-unmeasured-tuning.md)).

## What you need

- 100 to 300 real markdown documents of the product. Synthetic documents are not
  accepted.
- Someone who serves users, to write the questions, and someone who knows the
  documentation, to judge them.
- An `ANTHROPIC_API_KEY`. A run makes 2 × 3 × (number of questions) rewrite
  calls, plus two token counts for the glossary.
- A one-line description of the product's domain.

## 1. Put the corpus in place

Copy the documents into `bench/corpus/`. The directory is not versioned.

## 2. Get the questions written, then freeze them

1. Send `bench/questions.example.yaml` to the person who serves users. They write
   30 to 50 questions in `bench/questions.yaml` without looking at the
   documentation, and fill in `authorship`.
2. Freeze the file and record its digest:

   ```bash
   docker compose run --rm app sha256sum bench/questions.yaml
   ```

## 3. Get the correct documents judged

Send the frozen `bench/questions.yaml`, its digest and
`bench/judgments.example.yaml` to the person who knows the documentation. They
fill in `bench/judgments.yaml`, with the digest in `judgments.questions_sha256`.
The bench refuses judgments recorded against another version of the questions.

## 4. Run once

Commit your work first: the run refuses a dirty tree.

```bash
docker compose run --rm \
  -e ANTHROPIC_API_KEY \
  -e GRIMOIRE_BENCH_DOMAIN="<one line describing the product's domain>" \
  -e GRIMOIRE_BENCH_COMMIT="$(git rev-parse HEAD)" \
  -e GRIMOIRE_BENCH_TREE_CLEAN="$([ -z "$(git status --porcelain)" ] && echo yes || echo no)" \
  app pnpm bench
```

The aggregate report is printed and written to `bench/output/report.md`.

Run once per question set. Do not change weights, stop words, the prompt or the
glossary and run again on the same questions: the second number would be tuned
to the questions.

## 5. Record the result

Write the result as an ADR in `docs/decisions/adrs/`, with status `proposed`,
and copy `bench/output/report.md` next to it as its annex
([`FR-0011`](../docs/requirements/functional.md#retrieval-measurement)):

- **recall@5 of 85% or more** in the best configuration: the ADR names the
  winning configuration, and its tuning replaces the initial values.
- **Below 85%**: record an open decision in `docs/decisions/open.md` with the
  numbers.

Keep `report-detail.md` out of the repository: it holds the question text.

## Reference

### Input files

| File | Written by | Rules |
| --- | --- | --- |
| `bench/corpus/*.md` | You | 100 to 300 documents. A document's identity is its file name without `.md`, or the `identity:` of its front matter. Two files with the same name need an `identity:` on one of them. |
| `bench/questions.yaml` | Someone who serves users | 30 to 50 questions. Each `id` uses only letters, digits, `-` and `_`. `authorship.role` is a job title, never a name, and cannot contain `(`, `)` or `\|`. |
| `bench/judgments.yaml` | Someone who knows the documentation | `questions_sha256` matches the frozen questions. Each key of `correct_documents` is a question `id`; each value cites documents by identity. `judgments.role` follows the rule of `authorship.role`. |

None of them is versioned.

### Variables

| Variable | Required | Default |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | yes | — |
| `GRIMOIRE_BENCH_DOMAIN` | yes | — |
| `GRIMOIRE_BENCH_COMMIT` | yes: a commit hash of 7 to 40 lowercase hex digits | — |
| `GRIMOIRE_BENCH_TREE_CLEAN` | yes: must be `yes` | — |
| `GRIMOIRE_BENCH_CORPUS` | no | `bench/corpus` |
| `GRIMOIRE_BENCH_QUESTIONS` | no | `bench/questions.yaml` |
| `GRIMOIRE_BENCH_JUDGMENTS` | no | `bench/judgments.yaml` |

### Output files

All under `bench/output/`, which is not versioned.

| File | Holds |
| --- | --- |
| `report.md` | Aggregates per configuration, confidence intervals, question IDs and the digests of every input. |
| `report-detail.md` | Per question: the text, the expected documents and the retrieved ones. |
| `rewrites.json` | The cache of query rewrites. The report's digest covers only the entries the run used. Deleting the file changes the numbers of the next run. |
