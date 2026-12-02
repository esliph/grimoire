# How to run the retrieval measurement

The bench measures recall@5 of four search configurations on a real corpus
([FR-0009](../docs/requirements/functional.md), [FR-0043](../docs/requirements/functional.md)).
It is disposable and imports nothing from `src/`.

## Prerequisites

- An `ANTHROPIC_API_KEY`. A run makes 2 × 3 × (number of questions) rewrite
  calls, plus two token counts for the glossary.
- A one-line description of the product's domain.

## 1. Put the corpus in place

Copy between 100 and 300 real product markdown documents into `bench/corpus/`.
The directory is not versioned. Do not use synthetic documents.

## 2. Get the questions written, then freeze them

1. Send `bench/questions.example.yaml` to someone who serves users. They write
   30 to 50 questions in `bench/questions.yaml` without consulting the
   documentation, and fill in `authorship`. Each question `id` uses only
   letters, digits, `-` and `_`. `authorship.role` is a job title, never a
   person's name: it cannot contain `(`, `)` or `|`.
2. Freeze the file and record its digest:

   ~~~bash
   docker compose run --rm app sha256sum bench/questions.yaml
   ~~~

## 3. Get the correct documents judged

Send the frozen `bench/questions.yaml`, its digest and
`bench/judgments.example.yaml` to someone who knows the documentation. They fill
in `bench/judgments.yaml`, with the digest in `judgments.questions_sha256`. The
bench refuses judgments recorded against another version of the questions.
`judgments.role` follows the same rule as `authorship.role`, and a key of
`correct_documents` that is not a question `id` is an error. Documents are cited
by identity: the file name without `.md`, or the `identity:` of its front
matter. Two files with the same name in different folders need an `identity:`
on one of them, or the corpus does not load.

## 4. Run once

~~~bash
docker compose run --rm \
  -e ANTHROPIC_API_KEY \
  -e GRIMOIRE_BENCH_DOMAIN="<one line describing the product's domain>" \
  -e GRIMOIRE_BENCH_COMMIT="$(git rev-parse HEAD)" \
  -e GRIMOIRE_BENCH_TREE_CLEAN="$([ -z "$(git status --porcelain)" ] && echo yes || echo no)" \
  app sh -c "pnpm bench"
~~~

The run refuses to start unless `GRIMOIRE_BENCH_COMMIT` is a commit hash and
`GRIMOIRE_BENCH_TREE_CLEAN` is `yes`, so the commit in the report is the code
that ran.

Run it once on a question set. Do not change weights, stop words, the prompt or
the glossary and rerun on the same questions.

## Result

- `bench/output/report.md`: aggregates, intervals, question IDs and input
  digests. `bench/output/` is not versioned: the gate step copies `report.md`
  next to the gate's ADR in `docs/decisions/adrs/` as its annex.
- `bench/output/report-detail.md`: question text, expected and retrieved
  documents. It stays out of version control.
- `bench/output/rewrites.json`: the rewrite cache. The report's digest covers only
  the entries this run used; deleting it changes the numbers of the next run.
