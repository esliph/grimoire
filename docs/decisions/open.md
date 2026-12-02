# Open decisions

What has not been decided yet, one item per section. Work that touches an open
item goes on, cites the ID and does not invent the answer.

Plans cited below live in `docs/superpowers/plans/`: Slice 0 is
`2026-09-09-slice-0-execution-foundation.md`, Slice 0.5 is
`2026-09-09-slice-0-5-retrieval-measurement.md` and Slice 1 is
`2026-09-09-slice-1-read-path.md`. Finding codes (`S05-E1`, …) point to
`docs/superpowers/reviews/2026-12-01-slices-0-1-plans-review.md`.

### OD-0001 — Who judges the relevance of the reference questions, and when?

- Status: open
- Context: FR-0009 wants the questions written by someone who serves users, not by the
  documentation's author, and the correct documents "established before any measurement",
  without saying by whom. Slice 0.5 Task 2 holds `consulted_documentation: false` in the same
  record as `correct_documents`, yet naming the correct documents requires knowing the
  documentation (S05-E1).
- Options known so far: (a) interim the plans implement: the questions are frozen first, with
  a recorded hash; the judgement is recorded separately (`judgments`) by someone who knows the
  documentation, before any run.
- Recommendation: the review proposes (a); it leaves open who that person is.
- Affects: FR-0009; Slice 0.5 Tasks 2 and 7.

### OD-0002 — Where does the synonym dictionary come from?

- Status: open
- Context: FR-0010 varies "morphological and synonym handling" as one variable and FR-0022 has
  the artifact carry a synonym dictionary per language, but no dictionary source exists. In
  Slice 0.5 `main.ts` (Task 6) passes no `synonyms`, so the linguistic arm runs with an empty
  map; Slice 1 Task 7 Step 1 copies the gate's values as the default tuning (S05-E2).
- Options known so far: (a) supply a dictionary and pass it in `main.ts`; (b) interim the plans
  implement: synonyms recorded as "not measured (no dictionary source)", with an empty map.
- Affects: FR-0010, FR-0011, FR-0022; Slice 0.5 Tasks 3, 6 and 7; Slice 1 Task 7.

### OD-0003 — What result counts as gate met when the confidence interval crosses 85%, and what counts as "the glossary is justified"?

- Status: open
- Context: FR-0011 sets the gate at recall@5 ≥ 85% in the best of four configurations, a point
  value; Slice 0.5 Task 6 computes `passed = best ≥ 0.85` with no spread. At 30 to 50
  questions the 95% CI is about ±10 to ±13 p.p., so 83% and 86% do not separate, and taking
  the maximum of four arms biases upwards. FR-0010 compares the arms, but no rule says which
  difference justifies the glossary (S05-E3).
- Options known so far: (a) the point value decides, as FR-0011 reads today; (b) a rule
  registered before the run, stated on the CI per configuration and the paired CI per
  difference; (c) interim the plans implement: the report shows the CIs, and the gate verdict
  states the CI and cites OD-0003 when it crosses 85%.
- Recommendation: the review proposes (b) — for example, "glossary justified" when the lower
  bound of the paired CI is above 0 — with at least three rewrite repetitions, and either "one
  shot, no retuning on this set" or a split between tuning and holdout questions.
- Affects: FR-0010, FR-0011; Slice 0.5 Tasks 6 and 7.

### OD-0004 — Will retrieval quality be measured again on the production corpus, and with what instrument?

- Status: open
- Context: the gate ADR drafted in Slice 0.5 Task 7 is revisited "when measured again on the
  production corpus", but no instrument for that exists: `docs/CONSTITUTION.md`, "Left out",
  records that the criteria of the FR-0043 spike are met once and never again (S05-D1).
- Options known so far: (a) interim the plans implement: the ADR's revisit-when uses an
  observable signal — the empty-search rate from the FR-0037 audit — and cites OD-0004;
  (b) a `TD` "no recurring retrieval measurement".
- Recommendation: the review prefers an observable signal, such as the empty-search rate.
- Affects: FR-0009, FR-0011, FR-0037, FR-0043; Slice 0.5 Task 7.

### OD-0005 — What does each role's health endpoint expose, and to whom?

- Status: open
- Context: Slice 0 Task 4 gives the `admin` and `query` servers a `GET /health` returning
  `{ role, status }`, pinned by a test; no FR covers it, so what it reveals and to whom is
  stated nowhere (S0-D1).
- Options known so far: (a) interim the plans implement: `GET /health` stays as written,
  cited to OD-0005; (b) a `draft` FR, once the person states the rule.
- Affects: FR-0001; Slice 0 Task 4.

### OD-0006 — Does inbound validation check identity immutability (FR-0016), or does FR-0015's location mapping replace it?

- Status: open
- Context: FR-0016 lists "immutability of the identity relative to the previous version of the
  same file" among the validation checks; FR-0015 makes a manual identity change a legitimate
  removal followed by creation. Slice 1 Task 6 reconciles the two in the plan only: validation
  detects and reports the change, and the outcome is removal plus creation, not
  quarantine (S1a-D1).
- Options known so far: (a) interim the plans implement: the plan's reading, cited to OD-0006;
  (b) an amendment of FR-0016, asked of its owner.
- Affects: FR-0015, FR-0016, FR-0018; Slice 1 Tasks 3 and 6.

### OD-0007 — When two files in one revision carry the same identity and language, which one, if either, is published?

- Status: open
- Context: FR-0016 requires the pair identity plus language to be unique and FR-0017
  quarantines per pair, keeping the last valid version served, but no rule chooses between two
  files claiming the same pair. Slice 1 Task 6 had "the first file in `ls-tree` order wins",
  which nobody stated and which can quarantine the published file in favour of a new
  copy (S1a-D1).
- Options known so far: (a) first file in `ls-tree` order wins; (b) interim the plans
  implement: both files go to quarantine with the reason "duplicate identity", and an
  already-published version keeps being served (FR-0017).
- Affects: FR-0016, FR-0017; Slice 1 Task 6.

### OD-0008 — Is FR-0021's "compact glossary" one per profile?

- Status: open
- Context: FR-0021 has the artifact carry "a compact glossary" with type and tag counts and the
  entity list. Built once over the whole published corpus and served to every profile (Slice 1
  Tasks 8, 10 and 21), its counts and entities reveal documents outside a profile, which
  NFR-0005 forbids: "neither content, nor count, nor score" (S1a-E3).
- Options known so far: (a) one glossary per artifact, as FR-0021 reads; (b) interim the plans
  implement: one taxonomy glossary per profile, over the documents that profile reaches, with
  FR-0021 amended or read accordingly.
- Recommendation: the review proposes (b), with a test that a restricted profile's glossary
  lacks the restricted document's tag and count.
- Affects: FR-0021, FR-0034, FR-0035, NFR-0005; Slice 1 Tasks 8, 10, 14 and 21.

### OD-0009 — Who registers a project, through which role or command — and so which process holds `GRIMOIRE_MASTER_KEY`?

- Status: open
- Context: FR-0012 says what registration takes and validates, not who calls it. Registration
  encrypts the repository credential, so its process needs the master key, which FR-0038 and
  CON-0001 keep away from the serving roles; FR-0040 limits the admin to rollback, pin and
  sync. In Slice 1 Task 5 `registerProject` has no production caller — only tests import
  it — and Task 4's master key row says only "read by `worker`" (S1a-E8).
- Options known so far: (a) interim the plans implement: `registerProject` stays a library
  function used by tests, and the master key row says "read by `worker`, and by whatever
  registers projects (OD-0009)".
- Affects: FR-0012, FR-0038, FR-0040, CON-0001; Slice 1 Tasks 4 and 5.

### OD-0010 — Where does each project's operations contract come from (FR-0020 "configurable per project")?

- Status: open
- Context: FR-0020 makes the name, description and parameters of each read operation
  configurable per project, and FR-0034 gives each endpoint its own contract, but nothing on
  the real path supplies one: Slice 1 Task 13 builds every artifact with the `DEFAULT_CONTRACT`
  of Task 9, and Task 27 shows a contract change only by calling `publish`
  directly (S1b-E2).
- Options known so far: (a) interim the plans implement: `DEFAULT_CONTRACT` for every project,
  cited to OD-0010.
- Affects: FR-0020, FR-0034; Slice 1 Tasks 9, 13 and 27.

### OD-0011 — With several environments, which pointers protect a version from retention, and is a pin per environment?

- Status: open
- Context: FR-0023 keeps one pointer per project and per environment, and lists the pin
  indicator among its contents; FR-0025 and FR-0026 speak of "the pointer" in the singular.
  Slice 1 Task 12's `applyRetention` reads one pointer, so it could discard the artifact
  another environment points to (S1b-D2 b).
- Options known so far: (a) interim the plans implement: retention protects every version any
  environment's pointer targets.
- Affects: FR-0023, FR-0025, FR-0026; Slice 1 Task 12.

### OD-0012 — What happens to a search or list `limit` above the maximum?

- Status: open
- Context: FR-0027 has search take a result limit, and FR-0032 says a high limit requested by
  the consumer "never silently degrades" the agent's context. Slice 1 Task 16 cuts silently at
  a maximum of 50 (S1b-D2 c); Task 21's MCP input schema rejects values above 50 for search
  and 200 for list (S1c-E1). FR-0029 names no limit for list (S1c-D1).
- Options known so far: (a) a silent cut at the maximum; (b) rejecting the request, as the
  Task 21 schema does; (c) interim the plans implement: clamp to the maximum and declare it in
  the response (`truncated: true`, `omittedResults` counted).
- Affects: FR-0027, FR-0029, FR-0032; Slice 1 Tasks 16, 18, 19 and 21.

### OD-0013 — How does the platform learn that serving adopted a version without giving the query role a write?

- Status: open
- Context: NFR-0002 bounds commit-to-availability latency by three terms and FR-0040 has the
  panel break them down, adoption included, but the query role holds no store credential
  (CON-0001) and only reads storage (FR-0033). In Slice 1 `adopted_by_serving_at` is inserted
  as `null` (Task 13) and set only inside a test (Task 23), so the panel (Task 24) and the
  end-to-end figure of Task 26 cannot be filled (S1c-E4).
- Options known so far: (a) adoption estimated as `pointer_rewritten_at` plus the pointer poll
  interval, declared as an upper bound; (b) the first appearance of the version (`baseVersion`)
  in the externally collected audit lines (FR-0037); (c) a marker in storage, which requires
  revisiting FR-0033; (d) interim the plans implement: the panel shows "not measured" for
  adoption and total, and Task 26 does not claim the end-to-end figure.
- Affects: NFR-0002, FR-0033, FR-0037, FR-0040, FR-0042, CON-0001; Slice 1 Tasks 13, 23, 24
  and 26.

### OD-0014 — Do the taxonomy glossary resource's title and description travel in the artifact (FR-0020)?

- Status: open
- Context: FR-0020 carries the name, description and parameters of the read operations in the
  artifact because the model reads them, and P5 treats text exposed to the agent as a prompt.
  The glossary resource (FR-0021) is not an operation, and Slice 1 Task 21 writes its title
  and description in code (S1c-E1).
- Options known so far: (a) a `draft` change to FR-0020 that carries them in the artifact;
  (b) interim the plans implement: they stay in code, cited to OD-0014.
- Affects: P5, FR-0019, FR-0020, FR-0021; Slice 1 Task 21.

### OD-0015 — Is the full artifact rebuild per publication kept as the corpus grows, or does it become incremental?

- Status: open
- Context: FR-0042 measures the cost of a complete rebuild, "with which the decision on
  building incremental rebuild is taken", and keeps incremental rebuild out of scope; the build
  time is one of NFR-0002's three terms. Slice 1 Task 26 had turned that decision into a line
  in another ADR's measurements attachment (S1c-D2).
- Options known so far: (a) interim the plans implement: full rebuild; the Task 26 attachment
  only records the numbers and cites OD-0015; (b) incremental rebuild.
- Affects: FR-0042, NFR-0002; Slice 1 Task 26.

### OD-0016 — May the retrieval gate run on a real third-party corpus while the product has no documentation of its own?

- Status: open
- Context: FR-0009 requires "a real corpus of 100 to 300 documents" and questions written by
  someone who serves users; Slice 0.5 Task 7 stops without that data and forbids a synthetic
  corpus. The product has no documentation yet, so the corpus, the questions and the judgments
  (OD-0001) do not exist and FR-0011's gate cannot be recorded. FR-0009 does not say the
  documents must be the product's own; whether a third party's real documentation measures
  what the gate is for was never decided.
- Options known so far: (a) wait until the product has documentation: Slice 1 does not start
  and the schedule slips, which the spec accepts; (b) run on a real third-party corpus in
  Portuguese, with questions and complete judgments made by people who serve its users: the
  result says how the design behaves on that corpus, not on the product's, and the gate ADR
  states that limit; BR-TaxQA-R (CC BY-4.0) is the closest known candidate, but its questions
  were written by the corpus's publisher, with the law open, so the record's
  `consulted_documentation` cannot be `false`, and cutting it to 100–300 documents with
  random distractors makes the search easier than a production corpus; (c) amend FR-0009 or
  FR-0011, for instance deferring the gate until documentation exists and starting Slice 1
  with the initial tuning values.
- Not an option: a synthetic corpus, English-language data (the linguistic variable is
  Portuguese-specific), or judgments limited to what some system already retrieved (they
  understate the correct set, and recall@5 assumes it is complete).
- Recommendation: (a), or (c) if the delay is costly; (b) only with access to a public real
  documentation and to someone who answers its users' questions. The person decides.
- Affects: FR-0009, FR-0011, FR-0043, OD-0001; Slice 0.5 Task 7; the start of Slice 1.
- Closed by: ADR 0003 (proposed). The person chose (c) on 2026-12-02: the gate blocks nothing, no observable trigger, Slice 1 starts with the plan's initial values. The item moves to `resolved` when the ADR is accepted.
