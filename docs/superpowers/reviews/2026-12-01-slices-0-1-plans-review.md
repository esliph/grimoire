# Review of the Slice 0, 0.5 and 1 implementation plans

- **Date:** 2026-12-01
- **Reviewed:** [Slice 0](../plans/2026-09-09-slice-0-execution-foundation.md) (`S0`),
  [Slice 0.5](../plans/2026-09-09-slice-0-5-retrieval-measurement.md) (`S05`),
  [Slice 1](../plans/2026-09-09-slice-1-read-path.md) (`S1`), at commit `a63c890`.
- **Criteria:** engineering review (boundaries, contracts, responsibilities, abstractions, data and cost,
  testability), code style of the literal code blocks (blank lines, comments), and canon and
  documentation (routing of facts to the canon artifacts, IDs, statuses, Diátaxis page types).
- **Method:** five independent reviewers, one per plan and three for Slice 1 (Tasks 1–9, 10–17, 18–27).
  Every Critical finding was re-checked against the plan text before entering this report.

`S1:9437` is line 9437 of the Slice 1 plan. Severity: **Critical** blocks execution or breaks an
active requirement; **Important** raises the cost of change or execution, contained; **Minor** can
wait. Claims are tagged **[fact]** (verifiable in the plan or canon), **[inference]** or
**[hypothesis]** (needs a measurement or a run).

This is a point-in-time review. It is not canon and nothing updates it; the plans and the canon win
where they diverge from it after it was written.

## Verdict

The architecture of the three plans is sound and should not be redesigned. None of them is
executable as written: about ten tests fail against the code the same plan tells the implementer to
copy, and several contracts contradict active requirements (FR-0003, FR-0016, FR-0017, FR-0018,
FR-0020, FR-0025, FR-0026, FR-0032, NFR-0005).

## Cross-cutting patterns

1. **Tests that cannot pass.** The plan code was not run against the plan tests. Examples: the
   `work_items` CHECK rejects `claim` after a retry; an escape regex that always matches; identities
   `'a'`, `'b'` that are substrings of the surrounding text; assertions over double-encoded JSON;
   wrong "PASS — N tests" counts. The implementer either stalls on red or weakens the assertion.
2. **Correct in the task, wrong at the real consumer.** The most severe findings only appear when a
   contract is followed to the task that consumes it: `commitsTouching` logs a `HEAD` that never
   advances; `HandlerContext` promises atomicity the Slice 1 handlers do not have; the sync
   deduplicates by revision, so a profile-only or contract-only change never publishes.
3. **Existence leaks outside the profile (NFR-0005).** The direct read answers `out-of-profile`
   distinct from `not-found`; the taxonomy glossary is one per artifact for every profile; the audit
   records the identity.
4. **"Code comments cite canon IDs" (`S0:33`) produces pointer plus paraphrase.** About 70 comments
   restate the requirement next to its ID. Plus step-by-step comments (`// Step 1:`), unmeasured
   constants presented as measured, and false comments. Root fix: reword the constraint to "tests and
   commit messages cite IDs; a comment exists only for a reason, a measurement or a non-local
   invariant, and may then carry the ID".
5. **Decisions locked in the plan never reach the canon.** The partition by (language, profile)
   contradicts FR-0019 and FR-0022 while the Task 10 ADR records "one FTS5 table per language"; a
   tie-break rule for duplicate identities that nobody stated; missing `OD` items for serving
   adoption, the per-project contract source, multi-environment retention and relevance judgement.
   The glossary stays empty although the plans introduce more than ten domain terms.
6. **Documents created by the plans carry commands that do not run**, and no step executes them;
   several pages mix Diátaxis types.
7. **`CS-xxx` cited in code, tests and commits** (49 citations in Slice 1 Tasks 18–27 alone), against
   the plans' own Global Constraint. `CON-0008` is hard-coded in six commit messages although Slice 0
   creates it as "the next free `CON` ID".

## Slice 0 — Execution foundation

The architecture is right, but Tasks 3, 5 and 7 and the CI `verify` do not reach green with the
plan's own code, and the queue contract promises an atomicity the real Slice 1 handlers do not keep.

### Engineering

**S0-E1 · Critical — the `work_items` CHECK breaks every retry.**
- [fact] `S0:586-587` defines `CHECK (state = 'failed' OR last_failure_reason IS NULL OR state = 'pending')`.
  `promoteDueFailed` (`S0:1077`) moves the item to `pending` keeping the reason; `claim` (`S0:1088`)
  then sets `running` without clearing it, and the CHECK rejects the row.
- The test at `S0:1274-1301` (`attempts >= 2`) fails; Step 13 (`S0:1435`, "PASS — 4 tests") is false.
- [inference] In production the error rejects the `running` IIFE (`S0:1380`), which nobody awaits
  until `stop()`: an unhandled rejection kills the process (Node 22 default), and on restart the same
  item breaks `claim` again — a crash loop from a single failed item.
- Fix: FR-0003 requires exposing the reason for the last failure, so the reason survives the retry.
  ```sql
  CONSTRAINT reason_cleared_on_completion
    CHECK (state <> 'completed' OR last_failure_reason IS NULL)
  ```
  Also decide and write what the loop does with a store error: log and continue, or exit on purpose.

**S0-E2 · Critical — the single command depends on state outside the repository.**
- [fact] `verify` (`S0:114`, `S0:2185`) does not run `build`, yet three tests execute `dist/`
  (`S0:544`, `S0:1840`, `S0:2371`); `dist` is ignored (`S0:197`, `S0:269`) and CI checks out clean
  (`S0:310`).
- [fact] Task 1 never commits `pnpm-lock.yaml` (`S0:429`); the dev Dockerfile runs
  `pnpm install --frozen-lockfile || pnpm install` (`S0:214`).
- [fact] `node_modules` is a named volume (`S0:258`), and dependencies are added in prose with no
  install step (`@eslint/js` at `S0:191`, `undici` at `S0:2081`).
- Consequences: `verify` is red on a clean checkout and green locally against a stale `dist`;
  [inference] the `prod` stage with `--frozen-lockfile` and no lockfile fails, which breaks the
  `distributed` profile of Task 4 Step 12; the `undici` test cannot resolve the module. FR-0005
  ("same commands", reproducible) is not met.
- Fix: `"verify": "pnpm typecheck && pnpm lint && pnpm boundaries && pnpm build && pnpm test"`;
  a `docker compose run --rm app pnpm install` step in Task 1 that commits `pnpm-lock.yaml`; drop
  `|| pnpm install`; every task that touches dependencies writes them into the `package.json` block
  and runs the same install.

**S0-E3 · Critical — the Task 5 dependency-cruiser rules do not reach green and miss the likely path.**
- [fact] The role rule `from '^src/roles/([^/]+)/'`, `to '^src/roles/'`, `pathNot '^src/roles/$1/'`
  (`S0:2136-2137`) matches `src/roles/types.ts`, which is not under `$1/`; with
  `tsPreCompilationDeps: true` (`S0:2155`) the `import type` counts, so "passes on the current tree"
  fails.
- [inference] The npm rules `path: '^(pg|kysely|node-pg-migrate)($|/)'` (`S0:2113`, `S0:2144`) are
  matched against the resolved file (`node_modules/.pnpm/pg@…/node_modules/pg/…`) and never fire.
- [fact] The global `fetch` of Node 22 and `node:http` are not npm imports; no rule covers FR-0008.
- The rule comment (`S0:2132-2134`) describes an exception the same step removes; Task 4 writes
  `ActiveRole` in `roles/admin` (`S0:1675`) knowing it will move (`S0:2162`).
- Fix:
  ```js
  to: { path: '^src/roles/[^/]+/', pathNot: '^src/roles/$1/' },
  to: { dependencyTypes: ['npm'], path: '(^|/)node_modules/(pg|kysely|node-pg-migrate)/' },
  { name: 'roles-no-core-network', from: { path: '^src/roles' },
    to: { dependencyTypes: ['core'], path: '^(node:)?(http|https|http2|net)$' } },
  ```
  Add `no-restricted-globals: ['fetch']` for `src/roles/**` in `eslint.config.js`; create
  `ActiveRole` in `src/roles/types.ts` already in Task 4.

**S0-E4 · Critical — Task 7 does not run.**
- [fact] `apt-get install postgresql-client` on `node:22-bookworm-slim` (`S0:2546`) installs client 15;
  the server is 17 (`S0:232`). `pg_dump` refuses a newer server major ("server version mismatch"), so
  the test at `S0:2525` fails.
- [fact] The script (`S0:2574`) calls `docker compose run`, but Step 6 (`S0:2583`) runs it inside the
  `app` container, which has no docker.
- Fix: install `postgresql-client-17` from the PGDG repository in the `base` stage; delete
  `scripts/exercise-restore.sh` and exercise with
  `docker compose run --rm app pnpm vitest run tests/integration/backup-restore.test.ts`.

**S0-E5 · Important — `HandlerContext` promises an atomicity the real consumers do not have.**
- [fact] `S0:974-978`: "the handler's effect and the item's completion marking are committed
  together"; `S0:1052-1056`: "an item that went back to `pending` left no effect behind it".
- [fact] The Slice 1 handlers write outside `tx` — `recordSync(deps.db…)` (`S1:7478`, `S1:7500`),
  `syncQuarantine` (`S1:7549`), `updateLocations` (`S1:7553`), `recordVersion` (`S1:7647`) — and do
  external I/O inside the handler: `deps.client.fetch` (`S1:7486`), `publish(...)` to storage
  (`S1:7640`).
- The FR-0003 idempotence in Slice 1 comes from recomputation per revision (`S1:6883`), not from
  `tx`; the `resetRunning` comment is false for those handlers, and the next handler author will
  trust `tx`. [hypothesis] Each item holds a transaction open across network fetch and upload
  (idle-in-transaction, holds vacuum).
- Fix: state the real semantics — at-least-once delivery, handlers must be idempotent, `tx` exists
  to write the store effect, the completion and the next `enqueue` atomically. Record it as a
  `proposed` ADR. Replace the comment with the silent trap:
  ```ts
  // Commits with the item's completion. Effects outside it (other connections,
  // storage, git) repeat on reprocessing: handlers must be idempotent.
  tx: Transaction<Database>;
  ```

**S0-E6 · Important — a test-only table enters the production schema.**
- [fact] `migrations/1757376100000_create-test-effects.sql` (`S0:838-851`) joins the chain the
  `migrate` role applies in production; `TestEffectsTable` enters `Database` (`S0:856-865`); Slice 1
  keeps it (`S1:1949`). An applied migration only leaves through another migration.
- Fix: create the table in the tests' `beforeAll`
  (`` await sql`CREATE TABLE test_effects (item_id bigint PRIMARY KEY)`.execute(ephemeral.db) ``),
  insert through `sql` in the test handler, and remove the migration and the type.

**S0-E7 · Important — one test can never fail and another plants code in the real repository.**
- [fact] The secret test (`S0:2371`) runs the CLI without passing `ephemeral.url`, so the CLI
  inherits the compose `GRIMOIRE_POSTGRES_URL` (`S0:254`) while the scan (`S0:2381-2393`) inspects
  the ephemeral database, where nothing could have been written. Fix: replace the scan with a
  boundary rule — `src/cli/generate-credential` may not depend on `src/db`.
- [fact] `plantViolation` writes into `src/roles/query/` (`S0:2029`), the dev bind mount
  (`S0:257`); a killed run leaves the file behind and Task 5's `git add ... src/roles` (`S0:2201`)
  commits it. Fix: `__violation-*.ts` prefix, ignored in `.gitignore`.

**S0-E8 · Important — two dependencies point the wrong way.**
- `checkSecret` lives in `src/cli/generate-credential.ts` (`S0:2301`), but its real consumer is the
  `query` role (`S1:8807`). Fix: `src/credentials/verifier.ts` with `generateCredentialPair` and
  `checkSecret`; the CLI becomes only `main`.
- `runMigrateRole` (`S0:671-690`) spawns `pnpm exec node-pg-migrate` with a cwd-relative
  `migrations`: the production runtime depends on the package manager; the argument list is
  duplicated at `S0:113` and the `migrate` script is never used; the contract says "rejects with the
  process exit code" (`S0:454`) while the code rejects with an `Error`. Fix: the programmatic
  node-pg-migrate `runner` with an absolute `dir` (same `pgmigrations` table, so the ADR reason
  holds).

### Code

**S0-C1 · Important — excess, paraphrasing, narrating and false comments (~23 instances).**
- Pointer plus paraphrase (~8): `S0:372-376`, `666-670`, `974-978`, `1185-1188`, `1762-1766`; the
  same FR-0003 sentence three times (`975-977`, `1294-1295`, `1402-1403`).
- Narration of the plan or slices (~5): `S0:768-769` ("Task 4 replaces this file"), `1678-1679`,
  `1704`, `1731-1732`, `2134` ("if the exception bothers you").
- False (3): `S0:590` ("covers exactly the predicate of the work loop" — `claim` filters only
  `pending` and orders by `id`); `S0:2133` (an exception the step removes); `S0:667` ("and
  terminates" — the function returns).
- Echo (~7): `S0:746`, `1085`, `1383`, `1793`, `2289`, `2311`; the `// Populate / Backup / Restore /
  Verification` labels (`S0:2520-2535`) in a test that checks two behaviours and should be two tests.
- Keep: `S0:613` (int8 as string), `1193-1196` (lock pinning), `716`, `1555-1557`, `2305-2306`,
  `571-572`, `582-583`.
- Root cause and fix: cross-cutting pattern 4.

**S0-C2 · Minor — blank lines and test shape.**
- Multi-line scope glued to the neighbour (7): `S0:1782→1783`, `1785→1786` (three bootstrap `if`s),
  `394→395`, `1544→1545`, `764→765`, `1241→1242`, `679→680` (`child.on('error', reject)` glued to a
  multi-line callback).
- Detached preparation at `S0:1042-1044` — the `let query` the `if` overwrites stays glued to it:
  ```ts
  let query = db.selectFrom('work_items').select(COLUMNS).orderBy('id', 'asc');
  if (filter?.states !== undefined && filter.states.length > 0) {
    query = query.where('state', 'in', [...filter.states]);
  }

  const rows = await query.execute();
  ```
- The crash test (`S0:1848-1899`) has about nine blocks with polling duplicated inline
  (`1857-1868`, `1881-1892`) while `waitFor` exists (`1236`): extract `waitForState(db, state)` into
  `tests/integration/support/`.

### Canon and documentation

**S0-D1 · Important — `kanon` steps missing or with false content, although `S0:34` promises them.**
- Task 3 touches `src/db/**` and `migrations/` (`S0:813`, `853`) with no ADR step (nothing left to
  record if S0-E6 is applied).
- Task 4 creates `GET /health` returning `{ role, status }` in the `query` role (`S0:1709`), pinned
  by a test (`S0:1623`); no FR covers it and there is no `functional.md` step. Fix: a `kanon` step
  writing a `draft` FR if the person states the rule, or an `open` OD.
- Empty glossary: `Role` (closed set), `WorkItem`, `WorkItemState`
  (`pending|running|completed|failed`), `CredentialPair`, `secret`, `verifier`. FR-0001, FR-0003 and
  FR-0006 lean on them. Fix: `draft` rows in Tasks 1, 3 and 6 with Term and Name in code, definition
  left for the person (`kanon` does not invent definitions).
- `CON-0008` "Verified by: `tests/unit/config/`" (`S0:418`) points at tests that do not verify "only
  `GRIMOIRE_` variables"; the plan itself passes `DATABASE_URL` (`S0:676`), and `pg` reads `PG*`
  implicitly. Fix: `Verified by: review` until a real check exists (for example
  `no-restricted-properties` on `process.env` outside `src/config`).

**S0-D2 · Important — created documents claim commands and coverage no step executes.**
- `CONTRIBUTING.md` "Commands" (`S0:283-292`) [fact]: `docker compose up` starts `app`, whose `CMD`
  is `pnpm run build` (`S0:215`) — it compiles and exits; "Apply migrations" needs a `dist` the dev
  image does not have; "Continuous integration runs exactly these commands" is false (CI runs one of
  the four, `S0:310`). Step 8 (`S0:414`) adds a dated log citing `CS-006`, which does not resolve in
  the canon, to a working agreement; `S0:2615` calls that section a "canon item", which `AGENTS.md`
  says it is not.
- `backup-restore.md` (`S0:2439-2485`) mixes reference (a "Why" column), how-to ("Restoring"),
  explanation (slice narrative, `S0:2475-2478`) and a log; it claims "covers steps 1 to 3", but the
  test covers neither step 1 (master key) nor the documented command of step 3 (it calls
  `runMigrateRole`). Fix: one how-to page, no "Why" or slice narrative, claiming only what the test
  runs — or make the test run `node dist/src/main.js` with `GRIMOIRE_ROLES=migrate`.

### What is right

- `withExclusivity` pins the advisory-lock session through `db.connection().execute`, and the
  comment says why (`S0:1193-1196`) — the kind of comment that must exist.
- CON-0001 as a fast failure: `loadConfig` refuses `GRIMOIRE_POSTGRES_URL` and `GRIMOIRE_MASTER_KEY`
  in a `query`-only process (`S0:1554-1570`), with tests, a compose profile without them and a
  `printenv` check.
- A real, ephemeral database per test file (UUID name, `DROP DATABASE … WITH (FORCE)`); the
  `SIGKILL` crash test is a real proof of FR-0003.
- Boundary tests that plant the violation prove the rule fails instead of only proving the tree is
  clean.
- ADR 0001 does not invent drivers (`S0:791`): it asks the person or writes `pending`.

### Action priority

- Before executing: S0-E1, E2, E3, E4, E6 (an applied migration is irreversible), E5 (decide the
  semantics before Slice 1 writes its handlers).
- During: S0-E7, E8, C1, D1, D2.
- Can wait: S0-C2; ordering by `id` versus the `available_at` index at small N; `mkdtempSync` without
  cleanup (`S0:2506`); fixed ports in tests.

## Slice 0.5 — Retrieval measurement

The factorial design and the metrics are correct, but two method defects invalidate what the gate
hands to Slice 1, three tests fail as written and the fixtures never reach git.

### Engineering

**S05-E1 · Critical — whoever judges relevance must consult the documentation, but the schema
asserts nobody did.**
- [fact] `S05:491-505` holds `consulted_documentation: false` in the same file as
  `correct_documents: [cancelamento-de-nota]`; `S05:645-650` rejects the set if the flag is `true`;
  `S05:22` and `S05:427` ("defined before any measurement") do not say by whom.
- Filling `correct_documents` requires knowing the document identities, which requires the
  documentation. One `authorship` field covers two activities with opposite requirements: either the
  author declares something false, or the judgement comes from someone not recorded. [inference] The
  evidence for CS-011 is invalid and "established before any measurement" is unverifiable. FR-0009
  protects the question *text*, not the judgement.
- Fix: freeze the questions first (with a recorded hash); then someone who knows the documentation
  judges relevance, before any run.
  ```yaml
  authorship:
    written_by: …
    role: Support analyst
    date: '2026-09-20'
    consulted_documentation: false
  judgments:
    judged_by: …
    role: Documentation author
    date: '2026-09-22'
  ```
  Who judges and when is in no rule: an `OD`.

**S05-E2 · Critical — what Slice 1 inherits is labelled "measured" but was never varied.**
- [fact] The ADR table (`S05:2305-2311`) has a "Measured value" column for `stripDiacritics`, `stem`,
  `stopWords`, `WEIGHTS` and `synonyms`. `main.ts` (`S05:2162-2167`) does not pass `synonyms`, so
  `LINGUISTICS_ON.synonyms` stays `new Map()` (`S05:870`). `WEIGHTS` (`S05:1044`) and
  `PT_STOP_WORDS` (`S05:862`) are fixed across the four configurations. The real consumer is Slice 1
  (`S1:2996`: "replace the fields below with the measured values").
- Only the linguistic *bundle* is switched; the synonym half of FR-0010 never runs (no dictionary
  source). [inference] Slice 1 inherits hand-picked numbers with the authority of a measurement.
- Fix: columns "Value used" and "Varied in the measurement?"; `WEIGHTS` and stop words
  `no — fixed, not measured`; `synonyms` `not measured (no dictionary source)`. An `OD` on the
  dictionary source, or supply one and pass it in `main.ts`. In code:
  `// The linguistic variable is the bundle {stem, stripDiacritics, stopWords, synonyms} (FR-0010); its parts are not measured separately.`

**S05-E3 · Important — no uncertainty, a single sample of the rewrite and no pre-registered rule.**
- [fact] The gate is a single point (`S05:2015`, `passed = best ≥ 0.85`); deltas have no spread
  (`S05:2060-2063`); the cache freezes one sample of a non-deterministic process (`S05:437-439`,
  `S05:1404-1413`); nothing prevents retuning weights, stop words or prompt after seeing
  `failedQuestions` and rerunning on the same questions.
- [inference] With near-binary per-question recall at p≈0.85, the 95% CI is about ±12.8 p.p. at n=30
  and ±9.9 p.p. at n=50: 86% and 83% do not separate MET from NOT MET; picking the maximum of four
  arms biases upwards; "the glossary produces no measurable gain" cannot be decided without the
  paired CI of the delta; tuning on the test set is leakage.
- Fix: (a) per-question bootstrap with a 95% CI per configuration and a paired CI per delta;
  (b) R ≥ 3 rewrite repetitions (cache key with `|run=r|`), reporting median and spread; (c) a rule
  registered *before* the run for a CI crossing 85% and for "glossary justified" (for example, lower
  bound of the paired CI > 0) — FR-0011 does not cover it, so an `OD`; (d) declare "one shot, no
  retuning on this set" or split tuning and holdout.

**S05-E4 · Important — the bench does not measure the production path, and the ADR does not say so.**
- [fact] Both legs use `claude-opus-5` with a fixed prompt (`S05:1426-1447`); in production the
  rewriter is the consumer's agent (FR-0021, Scenario 3), and FR-0041 says the reference client is
  "not the product's agent". Production search adds language partitions, filters, restriction before
  ranking (FR-0035) and type/recency boosts (FR-0022); none is in the bench. No arm searches the raw
  question.
- [inference] The real verdict is "lexical + glossary + *this rewriter* is enough"; a weaker
  consumer changes the number. Rewriting in both legs (`S05:1145`) correctly isolates the glossary
  but hides how much recall comes from the LLM.
- Fix: a diagnostic "raw question" row (no rewrite, linguistics on/off, no API call, outside the
  gate); in the ADR context, "rewriter = claude-opus-5 + prompt X; the production rewriter is the
  consumer's agent", and a `revisit-when` that includes a change of consumer model; list the
  unmeasured production components as a bad consequence.

**S05-E5 · Important — the fixtures contaminate the real corpus and are never versioned.**
- [fact, reproduced in a temporary repository] `S05:107-108` ignores `bench/corpus/**` and negates
  `!bench/corpus/example/**`; a `**` rule excludes the directory and the negation does not re-include
  its files, so `git add … bench/corpus/example` (`S05:455`) fails with "paths are ignored": the
  Task 1 commit breaks and CI has no fixtures.
- [fact] `loadCorpus` is recursive and `main.ts` uses the default root `bench/corpus` (`S05:2143`),
  so the two synthetic documents enter the real corpus; `emissao-de-nota` is a plausible real
  identity and would raise `duplicate identity`.
- [fact] `ls bench/corpus/**/*.md | wc -l` (`S05:2219`) has no globstar in `sh`: it counts the
  fixture and misses root-level files.
- Fix: fixtures in `tests/fixtures/bench-corpus/`; ignore all of `bench/corpus/`;
  `find bench/corpus -name '*.md' | wc -l`, or rely on the guard in `main.ts` (`S05:2154`).

**S05-E6 · Important — results are not reproducible and data is lost silently.**
- [fact] The cache key is `${REWRITE_MODEL}|${arm}|${question.id}` (`S05:1497`), with no hash of the
  prompt, glossary or question text; the report carries no hash of the corpus, questions or cache.
  `catch { return []; }` (`S05:1110-1116`) and the `?? question.text` fallback (`S05:1963`) hide
  failures, although `S05:1379-1380` admits "a missing data point would bias the measurement
  downwards".
- Fix: `key = ${model}|${arm}|${sha256(prompt)}`; the report records the sha256 of `questions.yaml`,
  of the corpus manifest (identity + hash) and of `rewrites.json`, plus the commit; FTS5 errors go to
  a "queries rejected by FTS5" list; the query fallback becomes a `throw`.

**S05-E7 · Important — the committed "aggregate" report exposes real questions and a person's name.**
- [fact] `S05:31` commits only "the aggregate report", but `S05:2110` writes the text of every failed
  question, `S05:2111-2112` the identities, `S05:2022` `writtenBy`; `S05:2238` copies all of it into
  the ADR attachment, and `S05:2267` puts `<name>` in the ADR.
- Fix: `report.md` (aggregates, question IDs, role — versionable) and `report-detail.md` (question
  text and documents, in `bench/output/`, not versioned); the ADR records the role only.

### Code

**S05-C1 · Important — three tests fail as written and four test nothing.**
- Fail [fact]: `S05:829` — with two or more terms `/[^"]"[^"]/` always matches (`"nota" OR "fiscal"`
  contains `a" `); `S05:991` — the fixture has `tags: [nota-fiscal, emissao]` (`S05:207`), so
  "emissao" finds the document through the `tags` column with the layer off; `S05:1217` — identities
  `'a'`, `'b'`, `'c'` occur in "Domain", "public", "Document".
- Test nothing [fact]: `S05:995` ("nota" already matches through OR); `S05:1008` (the first assertion
  passes without the synonym, and comment `S05:1007` is false); `S05:1872` (p001 and p002 always
  appear in the per-question table, `S05:2121`); `S05:1222-1228` ("hundreds of tokens" tested with a
  ~2000-token cap over three documents).
- `S05:940` expects 12 tests; there are 11.
- Fix: unique identities and titles (`doc-alpha-001`); remove `emissao` from the fixture tags;
  contrast ON and OFF with a term with no shared surface (`search('cancelamos')`); compare
  `expandQuery` with and without the dictionary entry; look for `- **p001**` in the failures
  section; test escaping through `literal` directly or drop the test (`terms()` strips quotes).
  Measure the glossary token cost on the real corpus and report it (FR-0021).

**S05-C2 · Important — step-by-step, pointer paraphrase, duplicates and numbers without origin (~14).**
- Step by step: `// Step 1: queries…`, `// Step 2: two indexes…` (`S05:1930`, `S05:1943`) — extract
  `rewriteAll()` and `buildIndexes()`.
- Paraphrase next to the ID: `S05:328-333` (FR-0043), `850-853` (FR-0010), `1267-1272` (FR-0021),
  `1701-1706` (FR-0009), `1915-1920` — keep the pointer, or only the reason absent from the canon.
- Same comment twice: "parallel column" (`889-891`, `1088-1089`); "query time, not index" (`857`,
  `910-913`); "missing data point would bias" (`1379`, `1461`).
- Test echo: `S05:1683`, `1691`; `S05:1668` is opinion.
- Chosen, unmeasured constants not saying so: `WEIGHTS` (`S05:1044`), `PT_STOP_WORDS` (`862`),
  `max_tokens: 2048` (`1455`), literal `100/300` (`2154`), generic `MIN/MAX` with a message repeating
  "between 30 and 50" (`654`). For example:
  ```ts
  // Initial values, not measured; held fixed across the four configurations (FR-0010).
  const BM25_WEIGHTS = [0.0, 8.0, 4.0, 6.0, 6.0, 1.0, 0.6] as const;
  ```
- `S05:1409-1412` ("rejects temperature…") is an unverified [hypothesis] about the API: date and
  source it, or verify it in the run.

**S05-C3 · Minor — blank lines (5).** Accumulator detached from the `for` it fills (`S05:1679-1682`,
`1708-1711`, `1955-1957`); braced guard glued to the next statement (`S05:374-380`, `662-665`).

### Canon and documentation

**S05-D1 · Important — the ADR draft has the `kanon` shape but wrong content.**
- The title `<winning configuration> is the starting point…` (`S05:2253`) is false in the NOT MET
  branch; proposal: `NNNN — Retrieval gate <met|not met>: recall@5 <x>% (best: <config>)`.
- [fact] Confirmation (`S05:2318-2319`) cites FR-0042, which is about rebuild cost and query
  latency, not recall.
- `revisit-when` (`S05:2250`) depends on "measured again on the production corpus", for which no
  instrument exists (`CONSTITUTION.md`, "Left out"). Use something observable, such as the empty
  search rate from the FR-0037 audit, or an `OD`/`TD` "no recurring retrieval measurement".
- Consequences (`S05:2296-2299`) have no "Bad" (the `kanon` "only pros" anti-pattern): rewriter ≠
  consumer (S05-E4), single sample (S05-E3), synonyms not measured (S05-E2).
- `CS-xxx` in tests, code and commits (`S05:132`, `589`, `615`, `807`, `857`, `1003`, `1787`;
  commits `458`, `732`, `1136`, `2197`, `2334`) against `S05:33`: replace with the matching FR
  (CS-053 → FR-0022, CS-011 → FR-0009) or remove.
- Right: status `proposed`, written through `kanon`, "next free" number, `TEMPLATE.md` created in
  Slice 0 (`S0:445`).

**S05-D2 · Important — `bench/README.md` has a failing command, mixes types and hides open questions.**
- [fact] `S05:432-435` runs `pnpm bench` without `pnpm build` (the script runs `dist/…`, `S05:99`)
  and without `GRIMOIRE_BENCH_DOMAIN`, which `main.ts` requires (`S05:2147-2151`); the right command
  exists at `S05:2227-2230`.
- The page mixes explanation (`S05:399-406`, `421-425`), how-to and reference (cost). Proposal: a
  how-to "How to run the retrieval measurement", pointing to FR-0009 and FR-0043 for the why.
- The "Human dependency status" table (`S05:714-722`) is task tracking — not documentation, and not
  an `OD` either (`kanon`: "does not enter: a task"); it belongs in the plan checkbox or an issue.
  The real open questions behind it are `OD` items: who judges relevance (S05-E1), the synonym
  dictionary source (S05-E2), the rule when the CI crosses 85% (S05-E3).

### What is right

- The glossary is isolated by the same rewriter, with the rewrite cache reused across the linguistic
  arms (`S05:1145`, `1493-1497`) and a test that pins four calls (`S05:1818-1832`): a correct 2×2
  factorial design.
- Unambiguous, well-tested metrics: denominator k (`S05:1568`), macro and not micro with a correct
  numeric counterexample (`S05:1615`), deduplication (`S05:1604`).
- Bench isolation verified in both directions, with planted violations (`S05:137-151`).
- Explicit failure on model refusal or parse error (`S05:1460-1470`, `1375`) and validation of the
  cited identities against the corpus (`S05:674-679`).
- The gate is a `proposed` ADR with an attached report, nothing written into `docs/superpowers/`, a
  hard stop without real data (`S05:2221`) and an explicit contract with Slice 1.

### Action priority

- Before executing: S05-E1 and E3 (the protocol and the decision rule must exist before the first
  measurement), E2, E5 (the Task 1 commit breaks), C1, E7, the cache key of E6.
- During: S05-E4, D1, D2, C2.
- Can wait: S05-C3, the `MIN`/`MAX` names, the ADR attachment layout.

## Slice 1 — Tasks 1 to 9

A clean base (`src/domain` and `src/artifact` boundary, `ParseResult`, per-document failure, correct
`kanon` statuses), with three critical contract defects the plan only meets in Task 13 or never.

### Engineering

**S1a-E1 · Critical — `commitsTouching` walks the clone's `HEAD`, which never advances.**
- [fact] `commitsTouching` runs `git log --format=%H --reverse -- <scope>` with no revision
  (`S1:1058-1060`). The client only fetches (`S1:1016`), which moves `FETCH_HEAD` and remote refs but
  not `HEAD`; the plan has no `checkout`, `merge` or `reset`. The real consumer does `fetch` →
  `mainRevision` (returns `FETCH_HEAD`) → `deriveSynthesizedRemovals({ revision })` (`S1:7486`,
  `7499`, `7584`), and `S1:1330` ignores `revision` when listing commits.
- Every removal after registration is never synthesized (FR-0018); the cycle test of Task 13
  (`S1:7120-7138`) fails, and the implementer must fix Tasks 2 and 3 without guidance.
- Fix:
  ```ts
  commitsTouching(options: { dir: string; revision: string; path: string }): Promise<string[]>;

  async commitsTouching({ dir, revision, path }) {
    const scope = validatePath(path);
    const output = await git(dir, ['log', '--format=%H', '--reverse', revision, '--', scope]);

    return output.split('\n').map((line) => line.trim()).filter((line) => line !== '');
  },
  ```
  Pass `revision` in Task 3 and add a test: clone, remove on the remote, fetch, derive, expect the
  removal. [hypothesis] `diff-tree` without `-m` shows nothing for merge commits, so removals
  resolved in a merge are also lost.

**S1a-E2 · Critical — the known identities exclude removed and quarantined ones.**
- [fact] `const knownIdentities = new Set(candidates.map((c) => c.document.identity));` (`S1:2616`)
  holds only the batch that parsed; the JSDoc (`S1:2556`) claims it "includes the removed ones"; the
  consumer (`S1:7458`) calls `validateBatch(inputs, { canonicalLanguage })` with no reserved set.
- A document referencing a removed file goes to quarantine (FR-0016: "resolves successfully"); one
  broken header quarantines every document that references it, in cascade (FR-0017 granularity); a
  parse failure records `identity: null` (`S1:2575-2580`), so `wasPublishedBefore` is always `false`
  (`S1:2879-2882`) and the builder, which only reuses `was_published_before = true`
  (`S1:7600-7605`), stops serving the last valid version (FR-0017) — in the most common failure case.
- Fix:
  ```ts
  options: { canonicalLanguage: string; reservedIdentities: ReadonlySet<string> }

  const knownIdentities = new Set([
    ...options.reservedIdentities,
    ...candidates.map((candidate) => candidate.document.identity),
  ]);
  ```
  `reservedIdentities` = synthesized removals ∪ pairs of the previous artifact ∪ `previousIdentity`
  of the inputs; on parse failure, `identity: input.previousIdentity?.identity ?? null` (Task 13
  already has `previousByFile`, `S1:7428`).

**S1a-E3 · Critical — the taxonomy glossary is one per artifact and leaks counts across profiles.**
- [fact] `buildGlossary(documents, domainDescription)` takes no profile (`S1:3828`); the consumer
  builds it from all of `toPublish` (`S1:5175`); it is exposed as the same resource to every profile
  (`S1:11533`).
- Counts by type and tag, and the entity list, reveal documents outside the profile (NFR-0005:
  "neither content, nor count…") — the same class of leak Task 7 avoids with per-profile partitions.
- Fix: one `buildGlossary` per profile with the same `profileReaches` filter, stored per profile,
  with a test that the restricted profile's glossary lacks the restricted document's tag and count.
  The conflict with FR-0021 ("a compact glossary", singular) goes to the canon (S1a-D1).

**S1a-E4 · Important — the `registration.ts` barrel lets the admin reach the cipher, unseen by the
boundary rule.**
- [fact] `registration.ts` re-exports `projectCredential`, which calls `decrypt` (`S1:2127-2135`);
  the admin routes import `listProjects` and `readProject` from it (`S1:12354`, `12478`); the rule
  `serving-roles-no-cipher` (`S0:2123`) is evaluated edge by edge, without `reachable`, so Task 4
  Step 5 ("already protects the cipher") holds only for direct imports.
- Fix: the admin imports from `repository.ts`; `projectCredential` moves to a worker-only module
  (`src/projects/credential.ts`); the rule uses `to: { path: '^src/projects/cipher', reachable: true }`;
  repeat the Step 5 violation test through `registration`.

**S1a-E5 · Important — removal derivation applies the full current schema to old revisions.**
- [fact] `pairAt` calls `parseDocument` (`S1:1299`), which rejects any `schema_version` other than
  `CURRENT_SCHEMA_VERSION` (`S1:425`); invalid documents are skipped silently (`S1:1304`).
- At the first schema version change (FR-0014 anticipates it) the whole earlier history stops
  producing identities: removals vanish from the artifact and, through S1a-E2, their referrers go to
  quarantine.
- Fix: a tolerant `readIdentityPair(raw): { identity: string; language: string } | null` in
  `src/domain` that reads only the header and ignores the version. [hypothesis] The derivation runs
  on every `build_artifact` (`S1:7584`) with one or two `git show` per change across all history and
  may dominate NFR-0002 (~15 s); measure in Task 26 and, if confirmed, use one
  `git log --name-status -M <rev>` plus `git cat-file --batch`.

**S1a-E6 · Important — partition names are not injective; language and profile are not normalized.**
- [fact] `slug` lowercases and turns any other character into `_` (`S1:3244`); the schema accepts
  `language: z.string().min(2)` (`S1:372`) and the profile `profile: z.string().min(1)` (`S1:4302`).
- `pt-BR` and `pt-br`, or `support-team` and `support_team`, produce the same table name:
  `CREATE VIRTUAL TABLE` fails (the builder iterates distinct strings, `S1:5271-5272`) and the whole
  project build falls — one author typo stops all publication (FR-0017). `pt-br` against the
  canonical `pt-BR` also becomes a "translation" requiring `translation_revision`.
- Fix: opaque names `fts_${index}` (the `partitions` table, `S1:4888`, already maps
  `(language, profile)` to `table_name`); canonicalize `language` with `Intl.getCanonicalLocales`;
  validate `profile` as a slug.

**S1a-E7 · Important — `search-index` has three cost and contract problems.**
- "The bodies are stored only once" (`S1:2971`) is false: an FTS5 table without `content=` stores a
  copy of every column, so `body` and `body_stemmed` are copied into each profile partition
  (`S1:3500-3515`) and the artifact grows with the number of profiles. Either external content (one
  normalized table per language, partitions with `content='…'`) validated by a size test, or correct
  the sentence and record the cost in the ADR. [hypothesis] on the size until measured.
- `catch { return [] }` (`S1:3612-3618`) swallows a missing table and a corrupt file; expressions
  come from escaped literals, so an FTS5 syntax error should not happen. Remove the catch or narrow
  it to `fts5: syntax error`.
- [fact] `typeBoost` and `recencyBoostDays` (`S1:3138-3139`) are never read anywhere in the plan:
  FR-0022 ("boosts by type and by recency") is loaded but never applied. Apply them in the score, or
  record a `TD` with a trigger.

**S1a-E8 · Important — the registration contract has gaps.**
- `repositoryLocation: null` is accepted without validation (`S1:2197`) and the sync handler returns
  `ok` forever (`S1:7477-7480`): exactly the "project that never syncs" the JSDoc (`S1:2175`) claims
  to avoid. CON-0005 is about the absence of a remote, not of a repository; the tests already clone
  from a local path. Require `repositoryLocation` (URL or local path), or open an `OD`.
- Insert, `updateLocations` and `enqueue` run in separate transactions (`S1:2241-2261`), with a race
  between check and insert and an orphan clone when the insert fails. Use one `db.transaction()`.
- [inference] `registerProject` has no production caller — only tests import it (`S1:1623`, `2658`,
  `6149`, `6533`, `6931`, `12022`, `14179`) and the admin is read-only by FR-0040. The plan does not
  say which command or role registers, hence which process receives `GRIMOIRE_MASTER_KEY`.

**S1a-E9 · Important — `gray-matter` rejects natural YAML and keeps an unbounded cache.**
- `matter(raw)` (`S1:410`): js-yaml turns an unquoted `updated_at: 2026-09-01` into a `Date` and
  `content_version: 3` into a `number`, both failing `z.string()`. Every fixture quotes them, which
  hides the problem; a real author's documents go to quarantine.
- Without options, `gray-matter` caches `matter.cache[content]` without bound; the worker rereads all
  history at every build (S1a-E5), so the cache holds the text of every version.
- Fix: split the header by hand and use `yaml.parse` (the `yaml` package is already used in Task 9;
  the YAML 1.2 core schema produces no `Date`), with `z.coerce.string()` for versions and dates —
  which also removes one of the two YAML parsers.

### Code

**S1a-C1 · Important — two tests fail as written and expected counts are wrong.**
- `S1:3082-3085`: the `split` regex of `expandQuery` (`S1:3222`) already strips quotes, so
  `toContain('""')` is never true. Use
  `expect(expandQuery('nota "fiscal"', t)).toBe(expandQuery('nota fiscal', t))`.
- `S1:3735-3736`: identities `'a'`, `'b'`, `'c'`, `'d'` are substrings of "Domain", "Available",
  "cancellation", "Document"; use unique identities such as `identity-alpha`.
- Wrong "PASS — N tests": Task 1 (`S1:596`) 23 not 24; Task 7 tuning (`S1:3260`) 14 not 13; Task 7
  partitions (`S1:3625`) 11 not 12.

**S1a-C2 · Important — false comments and comments with invented origin (~78 comment blocks in scope).**
- False: `S1:662-663` — `receive.denyCurrentBranch` only affects push, not clone, and suggests a
  write into a read-only system. Remove both lines.
- Invented origin: `S1:3171-3176` says the values come from Slice 0.5, but Step 1 (`S1:2998-3004`)
  maps only five fields; `typeBoost`, `recencyBoostDays` and the generic weights have no origin. Write
  `// initial value, not measured; calibrate in Task 26`. Same for the glossary cap
  (`S1:3772-3774`).
- Step by step: `// Step 1:`, `// Step 2:` (`S1:2568`, `2613`) — extract `parseAndDeduplicate` and
  `rejectOrphans`.
- Copy next to the pointer: `S1:1309-1319` (FR-0018), `2551-2560` (FR-0016), `3821-3827` (FR-0021),
  `4030-4036` (FR-0020).
- Repeated: `S1:1009-1011` = `2199-2201`; `3925` = `4270`.
- Restated assertion: `S1:339` ("Required when and only when…"), which the parser already enforces.
- Comment on most declarations: five JSDoc blocks for seven exports in `document-schema.ts`.

**S1a-C3 · Minor — blank lines and Arrange/Act/Assert.**
- Block glued after `}`: `S1:422-423`, `1046-1047`, `3592-3593`, `3596-3597`, `2347-2348`; guard
  followed by another step: `S1:4126`, `4334`.
- Detached preparation: accumulators away from their `for` (`S1:2569→2571` `byKey`,
  `2617→2619` `approved`); lookup result away from its `if` (`S1:2586→2588` `seenIn` — the blank line
  goes between `key` and `seenIn`).
- Tests outside three AAA blocks: `S1:176-185` (two behaviours), `739-751` and `1674-1688` (four
  blocks), `2453-2455` (Arrange glued to Act).

### Canon and documentation

**S1a-D1 · Important — decisions and interpretations live only in the plan.**
- The partition by `(language, profile)` (`S1:2971`) is a costly artifact-format decision and changes
  the wording of FR-0022; the Task 10 ADR records "the two decisions … nothing more" (`S1:5351`).
  Add it as a third decision there (`proposed`) and propose the FR-0022 change to its owner.
- The FR-0015 × FR-0016 reconciliation (`S1:2295`): the canon still says "validation checks
  immutability". An `open` `OD` with the plan's reading, or an amendment of FR-0016 asked of its
  owner.
- An invented rule: on a duplicate key, "the first file in `ls-tree` order wins" (`S1:2586-2598`) —
  nobody stated it, and it can quarantine the already-published file in favour of a new copy. An
  `OD`.
- Singular glossary (FR-0021) × NFR-0005 (S1a-E3): an `OD` or an amendment.
- Right: no `BR` is created in `src/validation`, consistent with the `rules.md` policy.

**S1a-D2 · Minor — glossary scope and canon bookkeeping.**
- Task 1 Step 6 (`S1:600`) extracts only three terms; `AGENTS.md` says a closed-set value is a domain
  term — `entity`, `concept`, `action`, `guide`, `audience`, `translation revision` are left out.
- Domain terms born outside `src/domain` get no step: synthesized removal (Task 3), quarantine
  (Task 6), profile and allowed content (Task 9), taxonomy glossary (Task 8) — the last is a homonym
  of the canon `GLOSSARY.md` and needs "Not to be confused with".
- `CON-0008` (commit at `S1:1580`) does not exist yet; cite the CON by name or resolve the number at
  execution.
- The master key row (`S1:1570`) says "read by `worker`", but whoever registers also encrypts
  (S1a-E8).
- File Structure (`S1:63-98`) misses `profiles.example.yaml`, the migration and the change to
  `types.ts`.

### What is right

- Two digests with distinct roles (`S1:57`): file digest for integrity on load, content digest to
  prove a rebuild reproducible.
- `ParseResult` with `.strict()` rejects permission and unknown fields; conditional fields are tested
  both ways.
- Repository credential through env and a credential helper: never in argv or URL, `-c` before the
  subcommand so it does not persist, AES-GCM with a random IV and a tamper test.
- Synonyms expanded at query time, with a test proving the index does not contain them, and
  partitions with independent statistics.
- `src/artifact` does not depend on Postgres and is testable with `:memory:`; `kanon` steps use
  `draft` and `proposed` without promotion; the conditional ADR of Task 5 invents no reasons.

### Action priority

- Before executing: S1a-E1, E2, E3, E6, E9, C1, E4, D1.
- During: S1a-E5 (with the Task 26 measurement), E7, E8, C2.
- Can wait: S1a-C3, D2.

## Slice 1 — Tasks 10 to 17

The core design is right — two digests, partition by (language, profile), pin protected by the
immunity of the pointed version — but the real path has three defects against active requirements
and one existence leak.

### Engineering

**S1b-E1 · Critical — pointer writes outside serialization.**
- [fact] `rollback` and `setPin` write to storage directly from the admin route, outside the queue
  (`S1:12502`, `12526`). `publish` in the worker reads then writes without compare-and-swap
  (`S1:6066-6088`). `setPin` is a read-modify-write (`{ ...current, pinned: options.pin }`,
  `S1:6835-6843`). Retention deletes the file before marking it in the database (`discardVersion`,
  then `set({ discarded: true })`, `S1:6496-6508`). `fileSystemStorage.readPointer` returns `null` on
  any error, including EACCES and EMFILE (`S1:5655-5661`).
- [inference] FR-0003 serializes only the worker. Interleavings: publish reads "no pin", the rollback
  writes the pin, publish writes v_new without it — the rollback is undone silently (FR-0025);
  `setPin(false)` reads v1, publish writes v2, `setPin` writes v1 back — the publication is reverted;
  the rollback sees v3 "retained" while retention already deleted the file — the pointer targets a
  missing artifact (FR-0026); a transient error read as `null` makes publish ignore a pin. It is the
  only mutable element of the path (P3, FR-0023).
- Fix: the three admin writes become queue items (`rollback`, `pin`) and the panel reads the result;
  retention marks `discarded` first and deletes after; `rollback` checks that the artifact exists
  (and its digest) before writing the pointer; `readPointer` returns `null` only on ENOENT.
  ```ts
  await enqueue(deps.db, { type: 'rollback', project, payload: { version } });
  ```

**S1b-E2 · Critical — a profile-only or contract-only change never publishes through the real cycle.**
- [fact] The `sync` handler returns when the revision already has a version
  (`.where('origin_revision', '=', revision)` … `if (alreadyProcessed !== undefined) return;`,
  `S1:7502-7509`). `SyncDeps.profiles` is a value built at bootstrap (`S1:7389`, `7795`).
  `buildArtifactItem` passes no `contract`, so every artifact carries `DEFAULT_CONTRACT`
  (`S1:7620-7638`). Task 27 "proves" CS-044 by calling `publish` directly (`S1:14152` onwards),
  bypassing the cycle.
- Revoking a leaked credential (FR-0033: "rotation and revocation take the time of one publication")
  needs an unrelated document commit, [inference] and a worker restart. FR-0020 ("configurable per
  project") has no source on the real path.
- Fix: deduplicate on `(revision, digest(profiles + contract + tuning))`, or compare the content
  digest that would be produced; reread the profiles file at each build; wire the per-project
  contract source (an `OD` if undecided); make the Task 27 test go through
  `sync → validate → build_artifact`.

**S1b-E3 · Critical — search always declares `omittedResults` = 1.**
- [fact] `limit: limit + 1` (`S1:9437`), `truncated = rows.length > limit` (`S1:9443`),
  `omittedResults: truncated ? rows.length - limit : 0` (`S1:9479`): by construction the value is 1.
  FR-0032 and the Global Constraints (`S1:40`) require how many results were left out; list counts
  correctly (`Math.max(0, total.n - limit)`, `S1:10510`); Task 19 adds to the wrong value
  (`S1:10751`).
- Fix: `countPartition` next to `queryPartition` in `search-index.ts`:
  ```ts
  const total = countPartition(artifact.queryDb, partition, tuning, filters);

  omittedResults: Math.max(0, total - items.length),
  ```
  [hypothesis] Counting all matches is cheap at 1,000 documents; measure in Task 26.

**S1b-E4 · Critical — the direct read reveals out-of-profile documents, and the restriction rule is
duplicated.**
- [fact] `return { kind: 'out-of-profile', ... }` is distinct from `not-found` (`S1:10061-10063`);
  the `row.status === 'removed'` branch returns `reason` before checking the profile
  (`S1:10037-10058`); the `removals` table has no audience (`S1:4853-4861`); `profileReaches` is
  implemented twice, in `builder.ts` (`S1:5069`) and `read.ts` (`S1:9987`), while the
  `src/roles/query/restriction.ts` of the File Structure (`S1:90`) is never created.
- NFR-0005: "neither content, nor count, nor score reveals the existence of a document outside the
  profile's scope". Two copies of a security boundary rule will diverge.
- Fix:
  ```ts
  if (row === undefined || !profileReaches(identified.rule.allowedContent, toCanonicalDocument(row))) {
    return removalVisibleTo(identified, request) ?? { kind: 'not-found', identity: request.identity, baseVersion };
  }
  ```
  One `profileReaches(allowed, document)` in `src/artifact/profiles.ts`, used by builder and read;
  record audience, type and tags in the synthesized removal (the last version is in the history), or
  an `OD`.

**S1b-E5 · Important — the artifact format is a persisted contract with no version and silent
fallbacks.**
- [fact] No `format_version` in the DDL (`S1:4819-4896`). On load:
  `config.get('canonical_language') ?? 'pt-BR'` (`S1:8287`), `DEFAULT_CAPS` (`8288`), empty glossary
  (`8289-8295`), `tunings.get(language) ?? tuningFor(language)` (`8300`). `toCanonicalDocument` fixes
  `schemaVersion: '1'` and maps any status to `'active'` (`S1:4977-4979`). The redundant
  `possibly_stale` / `stale_reason` pair has no CHECK (`S1:4845-4846`).
- [inference] Worker and query run different versions during a deploy; an incompatible artifact
  loads "successfully", the watcher closes the previous one (`S1:8364-8367`), and the error appears
  per query. The content language is fixed in code (against `S1:46`); tuning from code contradicts
  FR-0019 ("what is not in it, it has nowhere to obtain"); `possibly_stale = 0` with
  `stale_reason = 'quarantine'` is representable.
- Fix: `config('format_version')` checked on load (unknown → refuse and keep the previous version);
  no fallbacks (a missing key fails the load); store `schema_version` in the document; derive
  `possiblyStale` from `stale_reason IS NOT NULL` and drop the column; the versioning decision goes
  into the ADR (S1b-D1).

**S1b-E6 · Important — swapping the artifact closes the handle in use and never deletes the old file.**
- [fact] The watcher does `loaded = next.artifact; … previous?.close();` (`S1:8364-8367`); the MCP
  handler takes `artifact` (`S1:11626`), awaits `identify(...)` with async argon2 (`S1:11638`) and
  then `transport.handleRequest(...)` (`S1:11676`). Cache files `${project}-${version}.sqlite` are
  never removed (`S1:8195-8201`).
- [inference] An in-flight request during the swap gets "database connection is not open", at every
  auto-publication (FR-0024). [fact] The query replica's disk grows by one artifact (tens of MB,
  NFR-0004) per publication.
- Fix: a per-request lease; the previous artifact closes and is removed with `rm` when `refs === 0`.
  ```ts
  acquire(): { artifact: LoadedArtifact; release(): void } | null
  ```

**S1b-E7 · Important — a circular dependency breaks Step 6, and "query does not write" is not checked
by automation.**
- [fact] `pointer-watcher.ts` imports `./loaded-artifact.js` (`S1:8312-8316`) and `loaded-artifact.ts`
  re-exports `./pointer-watcher.js` (`S1:8398-8403`); Slice 0 has `no-circular-dependency` as
  `error`, so `pnpm boundaries` fails at Step 6 ("Expected: exit 0").
- The new rule removes `publishing/pointer` and allows `publishing/storage` (`S1:7855`, `7864`),
  whose `Storage` type carries `uploadArtifact`, `writePointer` and `discardVersion`
  (`S1:5576-5587`): the rule comment ("never writes a pointer") states what the rule does not check
  (P6, CON-0006). `auth.ts` imports `checkSecret` from `src/cli/` (`S1:8807`).
- Fix: the test imports from `pointer-watcher.js` and the re-export goes;
  `export type ArtifactReader = Pick<Storage, 'readPointer' | 'downloadArtifact'>`, taken by
  `loadArtifact` and `startPointerWatcher`, with the query factory returning read-only storage;
  `checkSecret` moves to `src/credentials/` (S0-E8).

**S1b-E8 · Important — the build handler persists wrong data and is not idempotent.**
- [fact] `contentDigest: result.integrityDigest` (`S1:7651`, repeated at `S1:14301`); `publish` (the
  pointer swap, `S1:7640`) runs before `recordVersion` (`S1:7647`); `location` is assembled by hand
  (`S1:7653`), duplicating `versionPath`; `versionIdentifier` comes from `new Date()` (`S1:7622`).
- `base_versions.content_digest` stores the file digest, which changes at every build — Decision 2
  is void. [inference] A crash between swap and record leaves a live version unknown to the database
  (no panel, no rollback, no retention); a retry creates another version, against the design note at
  `S1:6883`.
- Fix: `PublishResult` carries `provenance` and `location`; record the version as a candidate before
  the swap and mark it published after; a deterministic identifier
  `${revision}-${contentDigest.slice(0, 12)}`, or reuse the version on retry.

**S1b-E9 · Minor [hypothesis] — cost on the hot path.** `prepare(...)` per request (`S1:9447`,
`10019`, `10038`); `SELECT *` loads the body only for the snippet and NFD normalization runs over each
whole body (`S1:9374-9393`); `extractSections` on every read (`S1:10068`); argon2 runs before the
rate limit (`S1:11638-11644`), so invalid credentials are unlimited. Probably within NFR-0001;
measure in Task 26 with authentication included. Improvements: prepared statements kept in
`LoadedArtifact`, FTS5 `snippet()`, an in-memory `sha256(secret) → profile` cache per loaded artifact.

### Code

**S1b-C1 · Important — comments paraphrase the canon next to the pointer; unmeasured constants
presented as fact (~15).**
- Docstrings retelling the FR: `rollback` (`S1:6762-6776`), `applyRetention` (`6465-6474`),
  `publish` (`6016-6024`), `identify` (`8816-8826`), `search` (`9396-9409`), `read`
  (`9997-10009`), `Staleness` (`9303-9308`).
- Same sentence twice: digest (`S1:4808`, `4903`); FR-0012 (`7470`, `7717`).
- Echo: `// The pin is the entire point of a rollback.` (`S1:6818`). Narration in tests:
  `// The artifact came out.` (`4595`), `// The candidate was retained.` /
  `// The pointer did not change.` (`5905-5907`).
- `S1:9435` justifies a count that is false (S1b-E3).
- No origin: `DEFAULT_CAPS` 24_000/400 (`S1:4787-4790`), `MAX_SEARCH_LIMIT = 50` (`9329`),
  `POINTER_POLL_INTERVAL_MS` (`8153`), the 10_000 sweep (`7727`). Write
  `// initial value, not measured; calibrate in Task 26 (NFR-0001)`.
- Keep only the pointer and reasons absent from the FR; the `rollback` docstring goes entirely (the
  test name already cites FR-0025 and FR-0026); keep reasons such as
  `// The reused one must not overwrite a pair the validation approved just now.`

**S1b-C2 · Minor — blank lines and Arrange/Act/Assert.**
- Detached preparation: `uploadedDigest` (`S1:6053-6055`), `current` (`6066-6068`), `detail`
  (`9447-9452`), `insertDocument` (`5189-5199`), `insertPartition` (`5262-5266`), `statement`
  (`5090-5094`).
- Declare/use pair split: `next` → `writePointer(next)` (`S1:6078-6088`, `6811-6822`); `setPin` keeps
  it together (`6842-6843`).
- Constant glued to the imports: `S1:8152-8153`.
- Tests outside AAA: `S1:4508-4524`, `5876-5890`, `5892-5911`, `8741-8754`; `expect` inside a loop
  (`5968`).

### Canon and documentation

**S1b-D1 · Important — the Task 10 ADR records the wrong decision and joins two.**
- Step 7 records "one FTS5 table per language" and "nothing more" (`S1:5351-5353`), while the code
  creates one partition per (language, profile) (`S1:5270-5287`), locked in Task 7 (`S1:2971`);
  FR-0019 says "one partition per language". Two decisions in one ADR, against `kanon`'s "one file
  per decision", and no bad consequence ("only pros").
- Task 7 claims "the bodies are stored only once", but FTS5 is not contentless (S1a-E7):
  [inference] size grows with the number of profiles (NFR-0004).
- Fix: three ADRs, or at least three explicit decisions — format, digests, partition (language ×
  profile), the last with the rejected alternative "partition per language plus filter" (loses
  NFR-0005), the consequence "index × number of profiles; mitigate with `content=''`" and a fitting
  `revisit-when`. Ask `kanon` to record the divergence from FR-0019 and ask the person whether the FR
  changes. Include the format version (S1b-E5).

**S1b-D2 · Important — rule gaps not recorded as `OD`.** `AGENTS.md`: "Record the gap as an `OD`".
`S1:48` resolves the `src/publishing/**` → `rules.md` tension well (cites FR, creates no BR), but:
- (a) the `out-of-profile` answer changes a query response with no FR (`S1:9514`), against the plan's
  own rule at `S1:48`, and conflicts with NFR-0005 (S1b-E4);
- (b) retention and immunity with several environments: the pointer is per environment (FR-0023),
  but `applyRetention` reads one (`S1:6482-6491`) and would delete the artifact another environment
  points to;
- (c) a silent cut at the maximum of 50 (`S1:9419`) against FR-0032 ("a high limit … never silently
  degrades");
- (d) what triggers publication of a profile-only or contract-only change (S1b-E2).

Fix: a `kanon` step writing an `open` `OD` in each task that meets a gap.

**S1b-D3 · Important — the CON row Task 13 writes would be false.** "`GRIMOIRE_ARTIFACTS_DIR` … read
by `worker` … absent from a process that takes on only `query`" (`S1:7809`). [inference] The query
role needs storage (Task 14 watcher) and so does the admin (rollback and pin, `S1:12502`); no
variable selects object storage, while CON-0004 requires three modes by configuration only. Fix: the
row says "read by worker, admin, query", plus a storage-mode variable.

**Minor — the plan diverges from itself.** File Structure (`S1:63-98`) lists
`src/publishing/pointer.ts` and `restriction.ts`, which no task creates, and omits `versions.ts`,
`pointer-watcher.ts`, `sync/translations.ts`, `sections.ts`, `operations/types.ts`; `PublishResult`
in Interfaces lacks `integrityDigest` (`S1:5387` × `6013`); "PASS — 11 tests" with ten tests written
in Task 13 (`S1:7800`) and Task 17 (`S1:10124`).

### What is right

- Two digests with separate roles (`S1:57`): the publisher checks the digest of what was uploaded
  before the swap (`S1:6047-6064`); the loader checks before serving and keeps the previous version on
  failure (`S1:8083-8107`) — P3 and NFR-0006.
- Partition by (language, profile), tested verifiably: identical scores with and without the
  restricted documents (`S1:9148-9174`) — restriction before ranking by construction.
- Pin and immunity designed together, with a "pin that does not self-destruct" test
  (`S1:6272-6292`); `RollbackResult` and `ReadResponse` are discriminated unions.
- The `AGENTS.md` × `rules.md` tension resolved explicitly at `S1:48`.
- The non-obvious reason recorded where someone would "optimize": reading the repository twice to
  allow reprocessing (`S1:6883`).

### Action priority

- Before executing: S1b-E1, E2, E3, E4, E7 (the cycle breaks Step 6), E8, D3 (do not write false
  canon).
- During: S1b-E5, E6, D1, D2, C1.
- Can wait or measure: S1b-E9 (Task 26), C2, the plan's internal divergences.

## Slice 1 — Tasks 18 to 27

The boundaries are right — restriction through the profile partition, the query role without store
access, operation names and descriptions from the artifact — but the path an MCP agent really walks
has four defects against active requirements, and several checks cannot fail or do not run as
written.

### Engineering

**S1c-E1 · Critical — the contract parameters carried in the artifact are ignored; the agent never
sees them (FR-0020, P5).**
- [fact] The contract carries `parameters` with model-facing descriptions (`S1:4047-4058`, for
  example `'Query text, in the corpus vocabulary'`), loaded from the artifact (`S1:8273`); yet
  `mcp.ts` fixes the schema in code — `inputSchema: { query: z.string().min(1), ...filters, limit:
  z.number().int().min(1).max(50).optional() }` (`S1:11435-11439`), list with `max(200)`
  (`S1:11505`); the glossary resource title and description are also in code (`S1:11537-11541`).
- FR-0020: "name, description and parameters … travel inside the artifact"; P5: text exposed to the
  agent is a prompt. Publishing a version that changes a parameter has no effect — a silent semantic
  change. Task 27 tests only the description (`S1:14398`).
- Fix: expose `entry.parameters` through the low-level `Server` (`registerTool` takes a Zod shape and
  converting JSON Schema to Zod is fragile [inference]); validate arguments with a schema compiled on
  artifact load (Ajv), Zod kept as an internal guard; a Task 27 case that changes a parameter
  description; for the glossary resource text, a `draft` change to FR-0020 through `kanon`, or an
  `OD`.
  ```ts
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: artifact.contract.map((entry) => ({
      name: entry.name,
      description: entry.description,
      inputSchema: entry.parameters,
    })),
  }));
  ```

**S1c-E2 · Critical — the direct read reveals an out-of-profile document, and Task 22 cements it
(NFR-0005).** [fact] `not-found` for a missing identity (`S1:10058`) and `out-of-profile` for an
existing one outside the profile (`S1:10063`); the Task 22 test asserts `toContain('out-of-profile')`
(`S1:11924`); the audit records the identity in `returnedIdentities` (`S1:11487`). A restricted
profile can enumerate identities by probing. Fix: answer `out-of-profile` with the same shape and
text as `not-found` (origin: S1b-E4); in Task 22, assert that the answers for `confidential` and
`does-not-exist` are equal except for the identity; audit `returnedIdentities` only when
`kind === 'document'`.

**S1c-E3 · Critical — the admin does not serve the panel bundle, and the panel–API contract is not
verified.**
- [fact] `setNotFoundHandler` returns `index.html` for any path outside `/api/` (`S1:12608-12616`),
  including `/assets/index-*.js` produced by `vite build`; `@fastify/static` appears nowhere in the
  plan. [inference] The browser receives HTML instead of the JS module and the panel is blank.
- [fact] The panel test only reads the file from disk (`S1:13114-13119`) and runs a regex over the
  text of `api.ts` (`S1:13121-13134`): it tests implementation, not behaviour.
- [fact] Interfaces says "types shared by direct import from src/" (`S1:12662`), but `web/src/api.ts`
  redeclares them by hand (`S1:12753-12787`); a panel–API divergence escapes the compiler.
- [fact] The manual step runs `pnpm panel` after `up -d` (`S1:13147-13148`), but the server reads
  `index.html` once at start (`S1:12609`).
- Fix: `@fastify/static` with `root: panelDir, wildcard: false` and `reply.sendFile('index.html')` in
  the fallback; an HTTP test — `GET /`, extract the script `src`, `GET` it, expect 200 with
  `text/javascript`; response types exported from `src/roles/admin/contract.ts` and imported by
  `web` as type-only.

**S1c-E4 · Critical — the third term of NFR-0002 is never recorded, and the design cannot record it.**
[fact] `adopted_by_serving_at` is only inserted as `null` (`S1:7520`), receives a value only inside
the Task 23 test (`S1:12221`) and is read by `adoptionMs` and `totalMs` (`S1:12437-12438`); the query
role does not write to the store (CON-0001) and only reads storage (FR-0033). The panel shows "—" for
adoption and total; CS-056, the "End-to-end latency" section of Task 26 and the exit gate
(`S1:14533`) cannot be met. Fix: an `OD` through `kanon` — "how does the platform know serving
adopted a version without giving the query role a write?" — with options: adoption estimated as
`pointer_rewritten_at` plus the pointer poll interval, declared as an upper bound; first appearance
of the version (`baseVersion`) in externally collected audit lines; a marker in storage (requires
revisiting FR-0033). Until it closes, the panel shows "not measured" and Task 26 does not claim
CS-056.

**S1c-E5 · Important — the truncation contract fails its own test and can exceed the cap silently
(FR-0032).**
- [fact] The "keeps at least one item" test (`S1:10626-10633`) expects `truncated: true`; the code
  cuts the snippet to 100 characters, the answer fits, `omittedByCap = 0` and it returns
  `truncated: false` (`S1:10732-10752`). Step 4 ("PASS — 8 tests", `S1:10781`) fails.
- [fact] When a single item still exceeds the cap, `best = 1` (`S1:10714`, `10728`) returns it over
  the cap with `truncated: false` — the silent degradation FR-0032 forbids.
- [fact] Size is measured as `JSON.stringify(value)` (`S1:10689`), while the wire carries
  `JSON.stringify(value, null, 2)` inside the JSON-RPC envelope (`S1:11427`). [inference] The real
  payload exceeds the configured cap.
- Fix: one `serializeForAgent` used both by the caps and by `asText`;
  `truncated = response.truncated || omittedByCap > 0 || snippetCut || size > cap`; adjust the test
  to that contract.

**S1c-E6 · Important — authentication and rate limit apply per JSON-RPC message, not per query.**
- [fact] `identify` → `checkSecret` runs argon2id (`m=19456,t=2`) on every POST, up to twice (current
  and previous verifier), with no cache (`S1:11638`, `8827` onwards); `limiter.allow` also runs on
  every POST (`S1:11644`).
- [inference] In stateless mode (`S1:11671`) a real MCP client sends `initialize`,
  `notifications/initialized`, `tools/list` and `resources/read` before the first query, each
  spending quota and argon2 (Task 27 admits it for `tools/list`, `S1:14479`). The 429 is plain HTTP
  outside JSON-RPC (`S1:11649-11660`): the client SDK sees a transport error and the model never gets
  the retry-after.
- [hypothesis] argon2 at these parameters costs tens of ms per check — a relevant share of the
  150 ms p95 of NFR-0001 — and Task 26 measures end to end without breakdown.
- Fix: the limiter counts only `tools/call` and `resources/read`; cache `Identified` per artifact
  version keyed by `sha256(secret)`, cleared on reload (rotation and revocation still take one
  publication, FR-0033); Task 26 reports authentication and operation separately.

**S1c-E7 · Important — checks that cannot fail or do not run as written.**
- Task 22, double encoding [fact]: the response `text` is already JSON and `JSON.stringify` escapes
  the quotes, so `not.toContain('"identity": "confidential"')` (`S1:11914-11915`) always passes and
  `toContain('"kind": "document"')` (`S1:11936`) always fails. Fix: parse
  `result.content[0].text` and assert on fields.
- CS-009 [fact]: the test rebuilds from a synthetic corpus (`S1:13953-13981`), not "from what was
  restored", yet `S1:13984` updates `backup-restore.md` saying step 7 was exercised; the text says
  "add at the end of the existing case" while the code creates a new `it`. Fix: restore, rebuild from
  the restored repository and store, and compare the content digest with the pre-backup one.
- Topologies: [fact] `verify-topologies.sh` neither registers nor publishes a project and does not
  wait for readiness before `walk` (`S1:14048-14056`) — [inference] 503 or connection refused;
  [inference] `topologies-functional.test.ts` calls `docker` from inside the `app` container through
  `pnpm verify` (`S1:14025`, `14138`). Fix: a host script with seed and `up --wait`, outside
  `pnpm verify`.
- "Only three writes" on the admin: [fact] the test probes five hand-picked paths
  (`S1:12287-12298`); no test proves an unauthenticated POST does not execute (only GET → 401,
  `S1:12136`); [fact] the hook does not `return reply` after `send` (`S1:12591-12596`), which the
  Fastify documentation marks as required [hypothesis about the effect]. Fix: collect routes through
  `onRoute` and assert the non-GET routes are exactly three; test that `POST /sync` without a
  credential returns 401 and creates no `work_items`.

**S1c-E8 · Important — the reference client does not walk a real MCP consumer's path (FR-0041).**
[fact] The client does hand-written JSON-RPC without `initialize`, reading only the first `data:`
line with a regex (`S1:13366-13400`); the same helper is copied in Tasks 21, 22, 26 and 27
(`S1:11111`, `11834`, `13707`, `14310`, `14327`). [inference] It proves the server answers *this*
client, not that an MCP client can connect (handshake, protocol version, headers) — the reason
FR-0041 exists. Fix: `walkthrough` over `Client` and `StreamableHTTPClientTransport` from
`@modelcontextprotocol/sdk/client` (already a dependency, `S1:11046`) with
`requestInit.headers.authorization`; tests and measurements reuse it, which removes the five copies.

**S1c-E9 · Important — the Task 26 measurement method does not support its conclusion (FR-0042).**
- [fact] Rebuild runs five repetitions, so the "p95" is the maximum (`S1:13643`, `13657`, `13694`):
  report median and min–max.
- [fact] Warm-up only for search (`S1:13756`), none for read; the cold case (first query after a
  pointer swap or artifact download) is not measured; reads rotate over five identities
  (`S1:13888`), a warm cache.
- [fact] A single run, and the report carries only the date (`S1:13855`): add hardware, Docker host,
  Node and SQLite versions and the commit.
- [fact] No stopping criterion: if the answer is "no" (`S1:13914`), nothing happens. Define it: open
  a `TD` or `OD` and profile before optimizing.
- The synthetic corpus repeats eight subjects (`S1:13572`); "realistic size" (`S1:13594`) was not
  measured.

### Code

**S1c-C1 · Important — about 30 comments are paraphrase, narration, step by step or false.**
- JSDoc paraphrasing the FR next to its ID: `list.ts` (`S1:10428-10441`, also repeating the design
  note at `S1:10152`), `caps.ts` (`10696-10704`, on a private helper), `audit.ts` (`10951-10963`),
  `mcp.ts` (`11393-11398`), `server.ts` (`11586-11595`), admin `auth.ts` (`12314-12322`), `read.ts`
  (`12361-12369`), `write.ts` (`12484-12488`), `rebuild.ts` (`13647-13651`), `latency.ts`
  (`13739-13743`), the topologies test (`13997-14004`).
- Step by step in the reference client: `// 3. Search.` and others (`S1:13414`, `13429`, `13441`,
  `13452`, `13470`).
- `CS` in code comments: `S1:11637`, `12432`, `12868`, `14036`.
- False: `S1:11608-11609` says the parser keeps Fastify from parsing, but the code calls
  `JSON.parse`, exactly like the default parser. Delete the parser and the comment.
- Unmeasured number as fact: "realistic size" (`S1:13594`).
- Keep: `S1:10726` (reason), `S1:13831` ("Deliberately high").

**S1c-C2 · Minor — Arrange/Act/Assert and blank lines.**
- At least 14 tests break AAA: several Acts with interleaved asserts (`S1:10299-10317`,
  `11174-11191`, `12135-12142`, `12264-12276`, `14398-14426`); Act inside `expect`
  (`10272-10276`, `11229`, `11233-11236`, `12281`); a loop doing Act and Assert together (`11246`,
  `12288-12297`). The Task 27 scenario tests need several Acts: one test per transition.
- Blocks glued after `}`: `S1:10472-10473`, `10476-10477`, `13804-13805`, `13841-13842`.
- Detached preparation of the `while`: `let low/high/best`, blank line, loop (`S1:10712-10716`).

### Canon and documentation

**S1c-D1 · Important — list gains behaviour FR-0029 does not describe, with no `kanon` step.** [fact]
FR-0029 speaks only of "optional filters by type, tags, entities and language"
(`functional.md:520-532`); the plan adds a `limit` parameter (`S1:10150`, `10445`, `4097`), "without
an explicit language, only the canonical one" (`S1:10320-10330`, `10449`) and ordering by title
(`S1:10375`). The `AGENTS.md` table maps `src/roles/query/**` to `functional.md`, and `S1:48` requires
recording the FR change first. Fix: a Step 0 in Task 18 — a `draft` change to FR-0029, or a new
`draft` FR, cited in the test names.

**S1c-D2 · Important — `CS` cited inside the repository, and a decision hidden in an attachment.**
- 49 `CS` citations in code blocks of this range: test names, comments, commits, the report generator
  (`S1:13855-13857`), the measurements attachment (`S1:14088-14113`), `verifications.md`
  (`S1:13153`). [inference] The natural reading of `S1:47` and of the constitution preamble ("a CS
  cited here does not resolve") is that the repository cites only FR, NFR and CON.
- The incremental rebuild decision (`S1:13919-13926`, `14097-14100`) becomes a line in another ADR's
  attachment. A choice among alternatives is an ADR (`proposed`); an open question is an `OD`.
- Fix: the attachment stays a reference of dated numbers with conditions; the decision gets its own
  ADR or `OD`, linked to FR-0042.

**S1c-D3 · Important — the reference client README command is wrong and no step runs it.**
- [fact] `GRIMOIRE_URL=... docker compose run --rm app pnpm reference-client` (`S1:13525-13527`) does
  not pass host variables to the container (compare `S1:14041-14043`, which uses `-e`);
  [inference] `localhost:3001` inside the container is the container itself; the command needs
  `dist/` and no step runs it.
- The page mixes explanation ("It exists because…", "It is not the product agent") and how-to.
- The inner fence inside the `markdown` block (`S1:13504`, `13524`) closes the plan's outer fence:
  a literal copy yields a truncated README.
- Fix: a how-to README (prerequisites, command with `-e` and the service host, expected output), the
  explanation replaced by a link to FR-0041, `~~~` for the inner fence, and a step that runs the
  command.

### What is right

- List enumerates through the profile partition (`S1:10152`, `10463`, `10482-10495`): count and rows
  come from the same reachable set, so the count leaks nothing, and FR-0035 has a single mechanism
  shared with search.
- Per-project isolation by construction with CON-0001 preserved: the credential is checked against
  the verifiers in *that* project's artifact (`S1:11636-11641`), and the served project list comes
  from configuration, not from the store (`S1:11714`).
- The fingerprint reconciles FR-0037 with CON-0002 (`S1:10798`); the audit line goes to stdout with
  no persistence.
- Tasks 22 and 27 are test-only, with "the fix goes in Task X, not here" (`S1:11752`, `14161`) —
  proving instead of presuming, and Task 27 covers change → publish → revert.
- Canon discipline: every `GRIMOIRE_` variable gets a row in the configuration CON (`S1:11728`,
  `12636`), the ADR stays `proposed` (`S1:14132`), nothing is written into `docs/superpowers/`, and
  the dependency-cruiser rule isolates the reference client both ways (`S1:13186-13201`).

### Action priority

- Before executing: S1c-E1, E2 (with S1b-E4), E3, E4 (open the `OD`), E5 (the test fails), the
  Task 22 asserts of E7, D1.
- During: S1c-E6, the rest of E7, E8, E9, C1, D2, D3.
- Can stay: C2 (apply when copying the blocks); the audit line schema and the fingerprint decision
  living only in the plan (document as reference when an external collector exists); the
  `buildMcpServer` signature diverging between Interfaces and code (`S1:11037`, `11399`); `AdminDeps`
  without `panelDir` (`S1:12005`); `LIKE` wildcards `%` and `_` in the tag filter (`S1:10475`, within
  the partition, so no leak); `ORDER BY title` without a tie-break (`S1:10492`) against the claim of a
  stable enumeration; the admin error handler turning everything into 400 with `error.message`
  (`S1:12599-12602`); 404 versus 401 enumerating served projects (`S1:11621-11633`); a fixed
  `latencyMs: 0` in the glossary audit (`S1:11553`); `toLocaleString('pt-BR')` in an English panel.

## Limits of this review

- **Blank lines between a validation call and the guard that follows.** The reviewers were briefed
  with a decision ("an assertion or validation call right above a guard is preparation: blank line
  before the `if`") that contradicts the installed code-style rule ("own preparation stays glued …
  the result of a lookup the `if` checks"; "the open and its error check stay glued"). Cases such as
  `const parsed = parse(...); if (!parsed.ok) throw` and `pg_try_advisory_lock` → `if` were left out
  of the report. Decide which rule holds before applying the code-style findings to those cases.
- **Nothing was executed.** Every finding comes from reading the plans against each other and against
  the canon; the one exception is the `.gitignore` behaviour of S05-E5, reproduced in a temporary
  repository. Findings tagged [hypothesis] need the run or the measurement they name.

## Overall order

1. Before executing any slice: the Critical findings above, the failing tests (S0-E1, E3, E4;
   S05-C1; S1a-C1; S1b-E7; S1c-E5, E7), and the Global Constraint on comments (cross-cutting
   pattern 4), since it shapes every code block copied afterwards.
2. Before Slice 1: the queue semantics (S0-E5), the gate protocol of Slice 0.5 (S05-E1, E2, E3) and
   the `OD` items listed under each plan.
3. During execution: the remaining Important findings, task by task.
