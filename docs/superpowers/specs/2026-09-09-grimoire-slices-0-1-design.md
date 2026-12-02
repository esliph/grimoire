# Grimoire — Slices 0, 0.5 and 1

> **Origin:** architecture survey [`grimoire-git-backed-knowledge-base.md`](../research/grimoire-git-backed-knowledge-base.md) and the knowledge architecture research [`ai-assistant-markdown-docs-without-rag.md`](../research/ai-assistant-markdown-docs-without-rag.md).
>
> **Name and organization:** the platform is called **Grimoire** and lives in the [`esliph`](https://github.com/esliph) organization, in the `github.com/esliph/grimoire` repository. Every reference to "the platform" in this document means Grimoire.
>
> **Status:** historical record of the design. The norm moved to the project's canon: requirements in [`docs/requirements/`](../../requirements/) and principles in [`docs/CONSTITUTION.md`](../../CONSTITUTION.md). When they diverge, the canon wins; this spec keeps the rationale, the scenarios and the success criteria.
>
> **Identifier convention:** the IDs `RF-xxx` (functional requirement), `RNF-xxx` (non-functional) and `CS-xxx` (success criterion) are preserved from the source document and carry internal cross-references. In the canon, `RF-001` is `FR-0001`; `RF-011a` is `FR-0043` and `RF-016a` is `FR-0044`; each `RNF` became an `NFR` or a `CON`, mapped in the header of `docs/requirements/non-functional.md`. `CS-xxx` exist only here. Identifiers are not reused: `RF-039` is deliberately vacant and remains reserved (`FR-0039`, revoked).
>
> **Language:** this document is written in English, as is the system. The two decisions are fixed in [Language convention](#language-convention), which also gives the authoritative translation of the names used here into the code identifiers.

---

## Context

The product needs an AI agent that answers questions about the domain from the documentation. Two earlier surveys have already settled the structural decisions this spec implements:

- **Where the documentation lives and who maintains it** — **Grimoire**, a self-hostable platform separate from the product, which is the maintenance workspace of the knowledge base and exposes it to the agent through a read server. The documentation repository is the publication substrate; the local repository is authoritative and the remote forge is optional.
- **Which knowledge architecture to use** — curated context plus agentic lexical search, without vector retrieval.

This spec covers the first three slices of the decomposition, treated as one unit because none of them delivers value on its own:

- **Slice 0** builds the execution foundation — a single software artifact that takes on distinct roles according to configuration, an operational store with migrations, a durable work queue, and the development and continuous integration cycle running the same commands.
- **Slice 0.5** is a measurement spike: before building the full read path, measure on a real corpus whether the central thesis — lexical search plus a vocabulary glossary is enough — holds, isolating the contribution of each layer.
- **Slice 1** delivers the whole read path: registration and sync of a documentation repository, schema validation with non-disruptive quarantine, build of a self-contained and immutable publication artifact, publication by pointer swap with rollback, and the read server with three operations and a taxonomy resource.

---

## Problem

Three things are missing, in this order:

1. **There is no execution foundation.** Without roles defined by configuration, a store with migrations and a durable queue, any read path built on top would be rework.
2. **The retrieval thesis has never been measured on a real corpus.** The research chose lexical search plus a glossary without vector retrieval, but the vocabulary mismatch between a user's question and a document's text is the number one risk of the whole architecture — and it remains a bet until there is a number.
3. **The documentation does not reach the agent.** Today there is no path by which a document committed together with the code shows up in an agent answer without a manual step.

The order is deliberate: Slice 1 is the only one that validates the retrieval thesis end to end, and it is cheaper to find out the thesis fails before building a collaborative editor on top of it.

---

## Goals

The expected value at the end is a narrow, verifiable statement:

> **The product's agent answers domain questions from documentation that was born together with the code, without anyone having to open the platform.**

Broken down by slice:

- **Slice 0** — the same software artifact starts in single instance and in distributed mode with no build difference; asynchronous work survives a process crash without duplicating effects; development and continuous integration run the same commands; the boundaries between roles are checked by automation, not by discipline.
- **Slice 0.5** — there is a dated record, with numbers, stating whether the thesis holds, which of the four configurations won and how much each mitigation variable contributed in isolation.
- **Slice 1** — a change committed to the product repository reaches the consumer without human action on the platform; an invalid document does not prevent the publication of the valid ones; the live version can be rolled back in one action; and query serving operates without reaching the operational store or the repository.

---

## Non-goals

Two scope boundaries cut across all requirements and are worth stating early:

- **The platform is read-only against the repository.** It clones, fetches updates and reads; it does not commit changes and pushes nothing to the remote. The whole write path — and the invariant of atomic publication and push that comes with it — belongs to Slice 2.
- **The admin panel is read-only**, with the single exception of the operations that move the version pointer. No authoring, review or translation goes in here.

The full list of what is deferred, with the target slice of each item, is in [Out of scope](#out-of-scope).

---

## Inherited constraints

Technology decisions already locked by the approved architecture survey. They are recorded here, and not in the body of the requirements, because they are input to technical planning, not an open choice:


| Decision                               | Locked choice                                                                                                       | Where it was decided  |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | --------------------- |
| Language and runtime                   | TypeScript on Node.js                                                                                               | Research decision 4   |
| Operational store                      | PostgreSQL, mandatory in all modes; no embedded alternative                                                         | Decision 8 and Section A |
| Search index in the artifact           | SQLite with FTS5, BM25 ranking, one table per language                                                              | Section D             |
| Morphological handling                 | Parallel column with Snowball for the languages that support it; tokenization with diacritic removal                | Section D             |
| Query serving protocol                 | MCP over HTTP, adopted on day 1 because the network boundary already exists by architectural decision               | Section D             |
| Credential verifier derivation         | Argon2 over a 32-byte random secret                                                                                 | Section D             |
| Packaging and development              | Containers, with the same set of commands in development and continuous integration                                 | Decision 8            |
| Repository integration                 | Plain git protocol on the critical path; forge programmatic interface only for non-essential conveniences           | Section C             |
| Admin authentication                   | Local, by e-mail and password, in the full identity slice; a single administrator by environment variable in this spec | Decision 18        |


---

## Language convention

The language this document is written in and the language the system is built in are independent decisions. This section fixes both, because the lack of that separation has already produced ambiguity.

**The code is written in English, entirely.** This covers identifiers of any kind — types, functions, variables, files and directories, tables and columns of the operational store, environment variables, command-line commands, routes and parameters of the exposed interfaces —, the field names of the canonical document schema and the values of its closed sets, the error messages and log lines emitted by the system, test names, commit messages in the repository and the documentation that lives inside the system's repository — README, contribution guide, operating procedures. Form conventions: `camelCase` for values and functions, `PascalCase` for types, `snake_case` for tables, columns and document schema keys, `UPPER_SNAKE_CASE` for environment variables, all prefixed with `GRIMOIRE_`, `kebab-case` for files and directories.

The visible copy of the admin panel is written in English too. An earlier version of this spec kept it in pt-BR, because its reader is the instance operator; that exception was dropped on 2026-12-01.

This spec, the surveys that originated it, the implementation plans and the project's canon were translated to English on 2026-12-01.

**The language of the base's content is data, not a property of the code.** The Slice 1 corpus is Brazilian Portuguese, and this shows up exclusively in the value of each document's `language` field and in the search tuning of the corresponding partition. No identifier changes because of it, and a corpus in another language would not require a single different line of code.

### Canonical names

This spec names things in prose, as concepts. The table below is the authoritative translation of these names into code: a plan that needs to refer to one of these concepts uses the form in the right column, and not a synonym of its own. Names absent from here are derived by the same conventions, without renaming an already fixed concept.

**Entities and structural concepts**


| In this spec                       | In code                                        |
| ---------------------------------- | ---------------------------------------------- |
| Platform                           | `grimoire` — package name and `GRIMOIRE_` prefix |
| Project                            | `project`                                      |
| Document                           | `document`                                     |
| Base Version                       | `base_version` / `BaseVersion`                 |
| Version Pointer                    | `version_pointer` / `VersionPointer`           |
| Profile Credential                 | `profile_credential` / `ProfileCredential`     |
| Quarantine Item                    | `quarantine_item` / `QuarantineItem`           |
| Work Item                          | `work_item` / `WorkItem`                       |
| Publication artifact               | `artifact`                                     |
| Taxonomy glossary                  | `glossary`                                     |
| Search tuning                      | `tuning` / `SearchTuning`                      |
| Index partition                    | `partition`                                    |
| Consumer profile                   | `profile`                                      |
| Execution role                     | `role` — `admin`, `worker`, `query`, `migrate` |
| Work queue                         | `queue`                                        |
| Operational store                  | `db`                                           |
| Inbound sync                       | `sync`                                         |
| Publication                        | `publish`                                      |
| Version rollback                   | `rollback`                                     |
| Pointer pin                        | `pin` / `pinned`                               |
| Retention window                   | `retention`                                    |
| Derived credential verifier        | `verifier`                                     |
| Plaintext secret                   | `secret`                                       |
| Integrity digest                   | `digest`                                       |
| Source point in the history        | `revision`                                     |
| Snippet                            | `snippet`                                      |
| Possibly stale                     | `stale`                                        |
| Language fallback                  | `fallback`                                     |
| Orphan reference                   | `orphanReference`                              |
| Removal record                     | `removalRecord`                                |
| Project endpoint                   | `endpoint`                                     |
| Recall@k / Precision@k             | `recall@k` / `precision@k`                     |


**Fields of the canonical document schema** (RF-014) — these are the keys of the metadata header, written by whoever authors the documentation:


| In this spec                       | In the document        |
| ---------------------------------- | ---------------------- |
| logical identity                   | `identity`             |
| language                           | `language`             |
| schema version                     | `schema_version`       |
| status                             | `status`               |
| removal reason                     | `removal_reason`       |
| type                               | `type`                 |
| title                              | `title`                |
| one-line description               | `summary`              |
| audience                           | `audience`             |
| tags                               | `tags`                 |
| entities                           | `entities`             |
| related documents                  | `related`              |
| related action documents           | `related_actions`      |
| content version                    | `content_version`      |
| last modified date                 | `updated_at`           |
| translation sync point             | `translation_revision` |
| body                               | file body              |


**Closed sets and lifecycle states**


| Set                             | Values                                                                                               |
| ------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Document type                   | `action`, `entity`, `concept`, `guide`, `faq`                                                        |
| Document status                 | `active`, `removed`                                                                                  |
| Document lifecycle              | `published`, `quarantined_serving_last_valid`, `quarantined_not_served`, `never_validated`, `removed` |
| Translation state               | `translation_in_sync`, `translation_stale`                                                           |
| Base Version lifecycle          | `candidate`, `published`, `retained`, `discarded`                                                    |
| Credential lifecycle            | `created`, `active`, `rotating`, `revoked`                                                           |
| Work Item state                 | `pending`, `running`, `completed`, `failed`                                                          |
| Work Item type                  | `sync`, `validate`, `build_artifact`, `publish`                                                      |
| Exposed read operations         | `search`, `read`, `list`, plus the `glossary` resource                                               |


---

## Design

### Slice 0 — Execution foundation

#### RF-001: Execution roles defined by configuration

The system is distributed as a single software artifact able to take on four roles: serving admin requests, background processing, serving read queries, and applying operational store migrations. Which roles a process takes on is determined by configuration at startup, never by a code or build variant. A process can take on all roles at once (single instance mode) or a subset (distributed mode). The migrate role runs and exits; the others stay active.

The background processing role is the only one that accesses documentation repositories. The read query serving role does not access the operational store nor any repository, and holds no credential for either.

#### RF-002: Communication between roles with no dependency on an internal network

Roles communicate exclusively through interfaces internal to the artifact and through the work queue, never through network calls to each other. Observable consequence: single instance mode works with no network port beyond those exposed to the outside world, and shutting down the background process in distributed mode produces no connection error in another role — only a buildup of pending work in the queue.

#### RF-003: Durable work queue with serialized execution

Asynchronous work is recorded durably in the operational store and survives a process restart. Background processing is exclusive: at most one instance processes work at a time, guaranteed by a mutual exclusion mechanism in the store itself, with no additional component. Work interrupted by a process crash is reprocessed, and reprocessing the same item produces the same result as a single execution.

The queue exposes, for each item: type, associated project, state, number of attempts, and reason for the last failure.

#### RF-004: Single operational store with versioned migrations

There is exactly one mandatory operational store, in all hosting modes. There is no embedded or reduced alternative for the simplest mode. The store schema evolves through versioned migrations, applied by the migrate role, with a record of which migrations have already been applied. Migrations can be applied incrementally on an existing store and require no manual intervention.

#### RF-005: Equivalent development and continuous integration environments

The whole development cycle — run, test, validate — runs in an isolated and reproducible environment, without requiring installation of a language runtime, store or build tool on the developer's machine. The only dependency allowed on the machine is the isolation mechanism itself. The development commands and the commands run by continuous integration are the same commands, not equivalents maintained in parallel.

Tests that depend on the operational store run against a real, ephemeral instance of the store, never against a mock or an embedded substitute.

#### RF-006: Profile credential generation from the command line

There is a command that generates a credential pair: a high-entropy random secret and its derived verifier. The secret is shown only once, at generation time, and is never persisted in plaintext anywhere in the system. The derived verifier is what is stored and what is distributed. There is no secret recovery operation — only replacement.

#### RF-007: Documented and exercised backup and restore

There is a written procedure that covers what needs backup (documentation repositories and operational store), what is disposable and rebuildable (publication artifacts and indexes), and how to restore each one. The procedure is exercised at least once on a populated instance, and the result of the restore is verified, not assumed.

#### RF-008: Architectural boundary checks in continuous integration

Continuous integration fails if the read query serving role starts to depend on access to the operational store or to documentation repositories, or if any role starts calling another over an internal network. This check is automated and runs on every change.

---

### Slice 0.5 — Measured validation of the retrieval thesis

#### RF-009: Retrieval measurement on a real corpus

A real corpus of product documentation, between 100 and 300 documents, is indexed and run against a set of 30 to 50 reference questions. The questions are written by someone who supports users, not by whoever wrote the documentation — the vocabulary mismatch between question and document is the variable under test, and it disappears if author and questioner are the same person.

For each question there is a known set of documents that answer it, established before any measurement.

The metrics are defined without ambiguity, because the gate of RF-011 depends on them:

- **Recall@k** — fraction of a question's correct documents that appear among the first `k` results. Measured at `k = 5` and `k = 10`.
- **Precision@k** — fraction of the first `k` results that are correct documents. Measured at the same cutoffs.
- **Aggregation by average across questions**, not over the total of question-document pairs. Each question weighs the same; otherwise, a question with many correct documents would dominate the result and mask failures on single-answer questions.

The report gives the aggregated values, the per-question values, and the named list of the questions that failed — the list of failures is the most useful input, because it shows *what kind* of vocabulary mismatch survives the mitigations.

#### RF-010: Isolation of the two mitigation variables

The measurement runs in four configurations, the result of crossing two independent variables:

- **Taxonomy glossary present or absent** — measures whether handing over the corpus's real vocabulary in advance (types, tags, entities) reduces the vocabulary mismatch. This is the entire justification for the glossary's existence; if there is no gain, the glossary is not justified.
- **Morphological and synonym handling present or absent** — measures how much of the linguistic tuning is actually needed, instead of assumed.

The report presents the four configurations side by side, not only the best one.

#### RF-011: Recorded decision gate

The result of the measurement is recorded as an explicit decision, with date and numbers.

**The gate is recall@5 ≥ 85%, averaged across questions, in the best of the four configurations.** If it falls below, Slice 1 is not started as specified: the hybrid retrieval discussion comes first, and this spec is revised. If it is at 85% or above, the record states which configuration won, and the winning tuning is the starting point of Slice 1's default tuning.

**Precision is measured and reported, but has no threshold**, and this is deliberate. The consumer of the search result is an agent that reads the first items and discards what does not fit; an irrelevant result among the first five costs a few tokens, while a correct document missing from the first five costs the whole answer. Recall is the constraint that bites. Precision goes into the record so that a future degradation is detectable by comparison, not as a pass condition.

**Translation note relative to the source survey:** the research sets the trigger at "retrieval accuracy &lt; 85%" without defining the metric. This spec translates "accuracy" as recall@5, for the reason above. The translation is deliberate and is recorded here so it does not pass in silence.

The record is an artifact of this spec, not a conversation. Without it, Slice 1 does not have its prerequisite satisfied.

#### RF-011a: Spike execution vehicle

Slice 0.5 runs on a **disposable bench**, not on Slice 1's production code. It does not go through project registration, does not build a publishable artifact, does not expose read operations and is not kept after the measurement.

What crosses the boundary between the two slices **is not the code, it is the parameters**: the winning tuning configuration and the shape of the glossary are carried into Slice 1 as configuration, per RF-011. This removes the circular dependency that would exist if the spike needed Slice 1 to run, and keeps Slice 0.5 cheap — which is the entire reason it exists first.

The accepted and explicit consequence: part of the indexing and glossary generation work is done twice, once in the bench and once in production. The cost is small compared to finding out late that the thesis does not hold.

---

### Slice 1 — Read path

#### RF-012: Project registration and inbound sync

A project is registered by providing the location of the documentation repository, the access credential when there is one, the path inside the repository where the documentation lives, and the canonical language. At registration, the full history of the repository is fetched — not only the current state, because diffs between versions and context reconstruction depend on it.

Registration validates its inputs before any processing. An unreachable repository, a rejected credential or a documentation path that does not exist in the repository make registration **fail at input**, with a message that points to the specific cause, instead of creating a project that never syncs.

Inbound sync works by periodic polling at a configurable interval, which is the default mode and works without the platform being reachable from outside. Push notification from the forge is optional and only reduces latency. An immediate sync action is always available in the admin panel.

#### RF-013: Strict scope, and read-only against the repository

The platform never accesses a file outside the project's configured documentation path, even when the repository contains code, configuration and other content.

**In this spec the platform does not write to the repository under any circumstance.** It clones, fetches updates and reads; it does not commit changes, pushes nothing to the remote and does not create or change any file. The write path — publication with atomic commit and push, and the corresponding invariant that the local repository is never ahead of the remote — belongs to Slice 2, together with authoring, and is declared in Out of scope.

Direct consequence: after a full cycle of sync, validation, artifact build and publication, the repository's file tree is **byte for byte identical** to the one fetched from the remote. This is an assertion checked by a test, not an implementation convention.

#### RF-014: Canonical document schema

Documents are structured text with a metadata block in the header, following a single canonical schema, versioned together with the platform and identical for all projects. The schema is not customizable per project.

The schema defines: immutable logical identity, language, schema version followed, status (active or removed), document type within a closed set, title, one-line description, audience, curated vocabulary tags, domain entities mentioned, references to related documents, references to action-type documents, content version, last modified date, **removal reason** — mandatory when and only when the status is "removed" — and, only in documents that are translations, the point in the canonical's history at which the translation was synced.

The fields above are described in prose; the keys actually written in each document's header are those in the [canonical names](#canonical-names) table, in English. The language of the document's content is independent of this and lives in the value of the `language` field.

There is no permission field in the document. Access restriction on content is derived from audience, type and tags; keeping a parallel field would create two sources of truth for the same decision.

References to related documents and to action-type documents point to documents in this base, never to product operations. The platform does not know the product's operation catalog and would have nothing to validate against.

#### RF-015: Stable logical identity, independent of location and language

The stable key of a document is the pair logical identity plus language. The file's location is only location: moving or renaming a document does not break direct read nor cross-references. The logical identity is identical across translations of the same document, so a cross-reference does not need to know in which language it will be read.

The system keeps the mapping between logical identity and location, and updates it on every sync. A manual change of the logical identity in a file is treated as removal of the old identity followed by creation of the new one — it is the only path by which an identity can change.

#### RF-016: Schema validation as the entry gate

Every document is validated against the canonical schema when it enters the system. Beyond structural conformance, validation checks: uniqueness of the pair identity plus language, immutability of the identity relative to the previous version of the same file, recognition of the declared schema version, and resolvability of each cross-reference **against the set of identities known to the project**.

A reference that points to a removed document **resolves successfully** — the identity remains reserved, and pointing to something that was removed is useful information, not an error.

This is the **first** of the two moments at which referential integrity is checked. The second is RF-016a, and the two have deliberately opposite consequences.

#### RF-016a: Referential integrity check at artifact build

Referential integrity is checked twice, at different moments, because the set it sees is different at each one.

RF-016 validates against the set of identities known at entry time. But the set actually **published** only closes at artifact build, and that is where a reference may have become orphaned by a path nobody controlled: the target fell into quarantine, or disappeared through an external change between validation and build.

At artifact build, **an orphan reference warns and does not block**: it is recorded in the publication report, with source and target, the artifact is built and the publication proceeds. Blocking here would let a single problematic document stall the publication of all the others — which is exactly what quarantine exists to avoid, and would undo the per-document granularity promise of RF-017.

The publication report is reachable from the admin panel and the count of orphan references is a tracked indicator, under the same regime as the other growth indicators of RF-040.

Summing up the asymmetry, which is the whole point of this requirement: **at entry, an orphan reference sends the document to quarantine; at build, it only warns.**

#### RF-017: Non-disruptive quarantine

A document that fails validation enters quarantine: it is visible in the admin panel with the specific reason for the failure, and **does not block the processing of the other documents**. Registering a repository with 200 disorganized documents results in the valid documents working and the invalid ones forming a work queue.

When the quarantined document **had already been published before** in a valid version, that last valid version continues to be served, marked as possibly stale. Old valid information is preferable to silence. When the document was never valid, it is simply not served.

The granularity of failure is the document, never the whole publication. And when the mismatch affects only one translation, the quarantine applies to the pair identity plus language, never to the whole identity.

#### RF-018: Removal record, including synthesized

Removing a document does not make its identity disappear. The identity remains reserved, and a direct read of it answers that the document was removed and why — not a resource-not-found error. This exists because the agent may have cited that document in an earlier conversation, and the citation deserves an explanation.

A removal record reaches the system by two paths, and in this spec they have **different destinations**:

- **Declared in the repository** — someone wrote, in the document itself, status "removed" with the reason. The document is validated normally and the record goes into the artifact.
- **Synthesized by the platform** — the file was deleted from the repository, or the identity was changed manually. The system detects the identity that disappeared and **synthesizes the record inside the artifact**, without writing to the repository, because the platform is read-only against it in this slice (RF-013).

The reason of a synthesized record is generated by the system and names what actually happened: file removed, or identity replaced, with the point in the repository history at which it occurred.

**The set of identities removed by synthesis is derived from the repository history**, not from state accumulated in the operational store. This matters: it means a full rebuild of the artifact reproduces exactly the same synthesized records, and that losing the operational store loses no removal record. Durability comes from the history, which is precisely why RF-012 requires the full history and not only the current state.

When Slice 2 brings the write path, synthesized records will also be persisted in the repository. Nothing in the contract exposed to the consumer changes because of it.

#### RF-019: Self-contained and immutable publication artifact

Each publication produces an immutable artifact that carries everything query serving needs to operate without reaching anything:

- full body of all published documents
- removal records, with identity and reason
- last valid version of the quarantined documents that had already been published, marked as possibly stale
- search index, with one partition per language
- search tuning per language
- contract of the read operations — name, description and parameters of each one
- per-profile content restriction rules
- derived verifier of each profile's credentials
- response size cap and snippet size cap
- rate limit per credential
- taxonomy glossary
- provenance: version identifier, source point in the repository history, integrity digest and generation time

The enumeration above is exhaustive as to what query serving uses to answer: what is not in it, it has nowhere to get from. The artifact also carries the identifier of the project it belongs to, which is addressing data and not answer data.

A plaintext secret **never** goes into the artifact. The derived credential verifier goes in; the secret it comes from does not.

Explicitly left out of the artifact: history and authorship (which live in the repository) and the query audit log (which is emitted by query serving itself and collected externally).

#### RF-020: Read operation descriptions treated as versioned content

The name, description and parameters of each read operation are configurable per project and travel inside the artifact. Changing them produces a new publishable version, with a reviewable diff and rollback in one action — the same treatment a document receives. The reason is that this description is read by the model and directly influences which operation it chooses: it is instruction content, not infrastructure configuration.

#### RF-021: Taxonomy glossary generated from the corpus

The artifact carries a compact glossary, derived from the published corpus, containing: the available types with counts, the real tag vocabulary with counts, the list of domain entities, the available audiences and languages, and one line describing the domain. The glossary **lists no document** — it is taxonomy, not an index.

The glossary is exposed to the consumer as a single-read resource, meant to be read at the start of the session. Its purpose is to let the model translate the question into the corpus's vocabulary **before** searching. Its context cost is on the order of hundreds of tokens at any point of the sizing envelope, and it does not grow proportionally to the number of documents.

#### RF-022: Search tuning per language

Search tuning is a property of a language, not of the system. The artifact carries, per language: spelling normalization including diacritic removal, morphological handling, stop word list and synonym dictionary. Per-field weights and boosts by type and by recency have a common default and can be overridden per language.

Synonyms are expanded at query time, not baked into the index — baking them into the index would inflate the artifact and prevent later tuning without a rebuild.

Documents of different languages live in separate index partitions. Filtering by language is choosing the partition, not filtering results.

#### RF-023: Publication by pointer swap

There is exactly one mutable element in the publication path: which version is live. It is recorded in a pointer, per project and per environment, stored alongside the artifacts and containing the version identifier, artifact location, integrity digest, publication time, source point in the history, and pin flag.

Publishing is: build the artifact, verify its integrity digest, and rewrite the pointer. Query serving checks the pointer periodically and reloads when it changes. No replica ever observes an intermediate publication state, even if the upload of the artifact to storage is partial.

The same mechanism works without variation in the three hosting modes — local file system, shared volume and object storage.

#### RF-024: Editing outside the platform's flow publishes on its own

A change committed to the mainline of the documentation repository triggers artifact build and pointer swap **automatically**, with no human approval on the platform. In this spec this is the only way content changes: someone commits to the repository, outside the platform. The documentation is born together with the code, in the same repository, and reaches the agent without a manual step.

*Terminology note:* "write path" means, throughout this spec, the platform writing to the repository — what RF-013 forbids and Out of scope defers to Slice 2. A commit made by a person or by a coding assistant, outside the platform, is not a write path in this sense; it is the input this requirement describes, and the platform only observes it.

The justification is that a change on the mainline of the product repository has already gone through the product's code review; requiring a second approval would be redundant. The gate that survives is schema validation, and it is enough because the granularity of failure is the document: the invalid document goes to quarantine and the others publish.

#### RF-025: Version rollback with pointer pin

Rolling back is rewriting the pointer to an earlier retained version. It is instantaneous, and requires neither a rebuild nor a new deployment cycle.

Rolling back **writes a pin** on the pointer. With the pin active, the system keeps syncing, validating and building candidate artifacts, but **does not swap the pointer** until someone explicitly releases it. Without this, the next change committed to the repository would silently undo the rollback — and the operator would lose control over which version is live exactly at the moment they asked for things to be left alone.

The admin panel shows, when there is a pin: at which version the pointer is pinned and how many candidate versions have been built since then.

#### RF-026: Version retention with immunity of the pointed-to version

The N most recent versions per project are retained, with N configurable and a default of 10. Retention defines the reach of rollback.

**The version pointed to by the pointer is never discarded, regardless of the retention window.** Without this rule, the pin would destroy itself: with the pointer pinned the system keeps building candidates, and the live version would end up leaving the window — query serving would lose the artifact it is serving. The window of N counts only versions that are not pointed to.

Rolling back to a version that has already left retention is **refused**, with a message saying the version is no longer available and listing the versions to which rollback is possible. A rollback never fails silently nor leaves the pointer pointing to a missing artifact.

#### RF-027: Search operation

Search receives a query text and optional filters by type, tags, entities and language, plus a result limit. It returns items ranked by relevance, each with logical identity, language, title, type, score, snippet, content version, last modified date and possibly-stale flag.

Search without an explicit language operates **only on the project's canonical language**. Searching all partitions and combining the results would be incorrect, not just costly: the relevance score depends on the corpus statistics of each partition and is not comparable across different partitions. Ordering results of different languages in one list would produce a meaningless order. Whoever wants another language asks for it explicitly.

#### RF-028: Direct read operation

Direct read receives a logical identity, optionally a language and optionally a section. It returns the useful metadata and the body of the document, with a possibly-stale flag.

If the document exceeds the configured size cap, the response is not truncated arbitrarily: it returns a summary of the available sections and requires the call to be repeated naming a section.

A direct read of a removed identity answers explaining the removal, per RF-018.

#### RF-029: List operation

List receives optional filters by type, tags, entities and language, and returns document rows with identity, title, one-line description and possibly-stale flag. It is the on-demand discovery layer, complementary to the glossary: the glossary gives the vocabulary, list gives the documents when they actually need to be enumerated.

Removed documents **do not appear** in search nor in list. The removal record is an answer to a reference someone already had, never a discovery result.

#### RF-030: Flagging of possibly stale content

The three read operations carry a possibly-stale flag, including list — an enumeration that hides the lag would break the promise that the agent never receives old content without knowing.

The flag covers two distinct cases with the same semantics for the consumer, and carries the reason so the agent can qualify the answer:

- a translation whose sync point with the canonical has fallen behind the canonical's current state
- a quarantined document being served in its last valid version

#### RF-031: Language fallback

When a language is requested and does not exist for that document, the response brings the content in the canonical language and signals that the returned language differs from the requested one, so the agent can warn the user. Incomplete translation coverage never shows up as silence or absence of results.

*Terminology note:* in this spec, "recall" refers exclusively to the retrieval metric of RF-009. The completeness of the set of translations is called **translation coverage**.

This signal is **distinct** from the stale flag, and the two can occur together: the first says "I do not have it in the language you asked for"; the second says "I have it, but it may be old".

#### RF-032: Response size cap with declared truncation

Query serving enforces a size cap per response and per snippet, configured in the artifact. When truncating, the response **declares that it truncated** and how many results were left out. A high limit requested by the consumer, or a very large document, never silently degrades the agent's context.

#### RF-033: Consumer identity validated locally

Each consumer identifies itself with a credential associated with a profile. Query serving validates the credential against the derived verifier that came inside the artifact, without querying the operational store, without calling a token issuance endpoint, and without depending on a synchronized clock. This is what allows it to operate on a network separate from the platform, with read-only access to the artifact storage.

Each profile accepts **two simultaneously active verifiers** — the current one and the previous one — to allow rotation without downtime. The procedure is: publish adding the new one, migrate the consumer, publish removing the old one.

Accepted and explicit consequence: rotation and revocation happen by publication, and take the time of a publication.

#### RF-034: Endpoint per project

Each project has its own endpoint, serving that project's artifact with its own operation contract and its own glossary. A credential is naturally scoped to one project, and content from one project appearing in a query to another stops being a possible class of failure.

#### RF-035: Content restriction applied before ranking

The rules that map profile to the allowed audiences, types and tags travel in the artifact and are applied **before** ranking. Filtering afterwards would leak the result count and score of a restricted document, even without delivering the content.

#### RF-036: Rate limiting per credential

Each credential has a rate limit configured in the artifact. At the expected volume the purpose is not capacity: it is to contain an agent stuck in a loop.

#### RF-037: Query audit log

Each query emits a structured line containing: time, credential, profile, project, operation, query text, returned identities, queried base version, requested language, returned language, number of items flagged as possibly stale, latency and truncation flag. The log is emitted for external collection, not persisted by the platform.

Three of these fields exist to make measurable, from real usage, problems the admin panel alone does not see: a mismatch between requested and returned language measures **translation coverage**, and the count of stale items measures old content actually served. The queried base version is what makes it possible to reconstruct, later, why the agent answered what it answered.

#### RF-038: Protected and restricted-use repository access credentials

Repository access credentials are stored encrypted, with a master key provided by environment configuration. **Only the background processing role decrypts them.** They are not returned by the admin interface in any form, not even masked — once saved, they can only be replaced.

The serving roles — admin and query — have no access to the master key. The component exposed to content the model influences does not even have the possibility of reaching the repository.

#### RF-039: *(vacant — pipeline suppression moved to Out of scope)*

This identifier is reserved and deliberately vacant. It described the marker that prevents a commit made by the platform from triggering the product's build pipeline. Since RF-013 establishes that the platform does not write to the repository in this spec, the requirement has no way to manifest here and was moved to Out of scope, targeted at Slice 2. The identifier is not reused, so that external references to this spec do not start pointing to something else.

#### RF-040: Read-only admin panel

The admin panel in this spec exposes, without allowing content editing:

- registered projects, with state and time of the last sync
- quarantine queue, per document, with specific reason and since when
- built base versions, with provenance, and which one is live
- pointer pin state and number of unpublished candidate versions
- report of the last publication, including the orphan references of RF-016a
- breakdown of the end-to-end latency of the last content entry: how long detection by sync, artifact build, and adoption of the new version by query serving took — the three terms that RNF-002 adds up
- work queue, with pending and failed items, each with type, project, state, number of attempts and reason for the last failure
- growth indicators: quarantine count between publications, count of accumulated candidate versions, and count of orphan references

The **only** write operations available are roll back version, pin and release the pointer pin, and trigger an immediate sync. None of them changes document content, and none writes to the repository.

Admin access in this slice is for a single administrator, configured by environment variable.

**Consumer profiles live in a configuration file**, which is the source of truth for profiles in this slice and contains, per profile: the derived verifier generated by the command of RF-006, the allowed content of RF-035, and the rate limit of RF-036. The plaintext secret never appears in it. The artifact build copies this content into the artifact without transforming it. Slice 5 replaces the file with management in the interface, without changing either the format inside the artifact or the behavior of query serving.

#### RF-041: Reference client for end-to-end verification

The delivery includes a minimal client that connects to a project's endpoint, authenticates with a profile credential, reads the glossary resource and exercises the three read operations. It exists because the slice's success criterion — "the agent answers without anyone touching the platform" — is not verifiable without a consumer, and it also serves as the instrument for the per-profile restriction tests and for the latency measurements of RF-042.

It is a Slice 1 deliverable and does not take part in Slice 0.5, which runs on the disposable bench of RF-011a.

It is not the product's agent, carries no decision loop or prompt, and is not part of the production surface.

#### RF-042: Measurement of rebuild cost and query latency

Two measurements are run and recorded, both on the real corpus and on a synthetic corpus at the top of the sizing envelope (2,000 indexed files):

- **Cost of a full artifact rebuild.** The decision on building incremental rebuild is made with this number in hand, and not before. Incremental rebuild is out of the scope of this spec.
- **Latency of the read operations**, in percentiles, measured at query serving. This is what makes the targets of RNF-001 and RNF-002 measurable instead of aspirational; without it, a performance target with no instrument is simply never checked.

The measurements and their numbers are recorded alongside the spec, under the same regime as the decision record of RF-011.

---

## Data model

### Project

**Description:** A knowledge base, corresponding to a product's documentation repository. One instance hosts several, all from the same organization.


| Field                      | Description                                        | Required    | Constraints                                                                       |
| -------------------------- | -------------------------------------------------- | ----------- | --------------------------------------------------------------------------------- |
| identifier                 | Stable name of the project                         | yes         | unique in the instance; forms part of the endpoint                                |
| repository location        | Where the remote repository lives                  | no          | absent means a local-only repository                                              |
| access credential          | Credential for the remote repository               | no          | stored encrypted; decrypted only by the worker role; never returned               |
| documentation path         | Repository subpath where the documentation lives   | yes         | the platform never touches anything outside it                                    |
| canonical language         | Source language of the project                     | yes         | the other languages are translations                                              |
| sync interval              | Frequency of the inbound polling                   | yes         | configurable default                                                              |


**Relationships:**

- Project → Document (1:N)
- Project → Base Version (1:N)
- Project → Pointer (1:N, one per environment)
- Project → Profile Credential (1:N)

---

### Document

**Description:** Unit of knowledge. Identified by the pair logical identity plus language; the file's location is only location.


| Field                              | Description                                              | Required    | Constraints                                                                                                                                                                                                        |
| ---------------------------------- | -------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| logical identity                   | Stable key of the document                               | yes         | immutable. Together with the language it forms the document's unique key, so the same identity repeats across translations and does not repeat within a language. Cross-references cite only the identity, without language |
| language                           | Language of this document                                | yes         | part of the key                                                                                                                                                                                                    |
| schema version                     | Version of the canonical schema followed                 | yes         | must be recognized by the platform                                                                                                                                                                                 |
| status                             | Active or removed                                        | yes         | removed is a removal record; the identity stays reserved                                                                                                                                                           |
| removal reason                     | Why the document was removed                             | conditional | mandatory when and only when the status is "removed". Provided by the author when declared in the repository; generated by the system when synthesized, naming what happened and the point in the history         |
| type                               | Classification of the document                           | yes         | closed set: action, entity, concept, guide, frequently asked question                                                                                                                                              |
| title                              | Title of the document                                    | yes         | —                                                                                                                                                                                                                  |
| one-line description               | Short summary; it is what list returns                   | yes         | does not go into the glossary, which is taxonomy and does not list documents                                                                                                                                       |
| audience                           | Profiles the document is meant for                       | yes         | part of the per-profile restriction                                                                                                                                                                                |
| tags                               | Curated free vocabulary                                  | no          | feeds search and glossary                                                                                                                                                                                          |
| entities                           | Domain entities mentioned                                | no          | feeds search and glossary                                                                                                                                                                                          |
| related documents                  | Identities of related documents                          | no          | each one must resolve; a removal record resolves                                                                                                                                                                   |
| related action documents           | Identities of action-type documents                      | no          | they are documents in this base, not product operations                                                                                                                                                            |
| content version                    | Version of the document's content                        | yes         | cited in answers                                                                                                                                                                                                   |
| last modified date                 | When the content last changed                            | yes         | —                                                                                                                                                                                                                  |
| translation sync point             | State of the canonical at which this translation was synced | conditional | mandatory only in a non-canonical document; basis of the lagging translation flag                                                                                                                               |
| body                               | Content in structured text                               | yes         | no binaries; diagrams in text and tables                                                                                                                                                                           |


**Requiredness and removal records.** The "Required" column above applies to a document whose file exists. A removal record has two forms, and they retain different things:

- **Declared in the repository** — the file still exists, with status "removed" and the reason written by someone. It is a complete document and all required fields apply.
- **Synthesized by the platform** — the file was deleted, so title, type, description, audience, content version, date and body have nowhere to come from. The system retains only **logical identity, language, status and generated reason**, which is exactly what RF-019 says the artifact keeps for removal records, and exactly what RF-028 needs to explain the removal to whoever cited the document.

A synthesized record is therefore a reduced projection of this entity, not a complete instance of it. The distinction matters because it is what says what direct read can promise in each case.

**Relationships:**

- Document → Document (N:M, by cross-reference) — resolved by logical identity, not by location
- Document → Quarantine Item (1:0..1)
- Document → Base Version (N:M) — a document takes part in several published versions

**Lifecycle:**

- `published` → `quarantined_serving_last_valid` → `published` (after correction)
- `published` → `removed` (removal record; identity remains reserved, indefinitely)
- `never_validated` → `quarantined_not_served` → `published`
- `translation_in_sync` → `translation_stale` (served, flagged) → `translation_in_sync`

---

### Base Version

**Description:** Immutable and self-contained publication artifact. It is the unit of deployment of the knowledge and the only thing query serving knows.


| Field                          | Description                                        | Required    | Constraints                                                                           |
| ------------------------------ | -------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------- |
| version identifier             | Key of the version                                 | yes         | immutable; cited in answers and in the audit                                          |
| project                        | Which project it belongs to                        | yes         | —                                                                                     |
| source point in the history    | Repository state that originated this version      | yes         | provenance                                                                            |
| integrity digest               | Integrity check of the artifact                    | yes         | checked on load                                                                       |
| generation time                | When it was built                                  | yes         | —                                                                                     |
| published content              | Body of all published documents                    | yes         | includes the last valid version of those in quarantine that had already been published |
| removal records                | Removed identities, with reason                    | yes         | may be empty                                                                          |
| search index                   | Index partition per language                       | yes         | one per language present                                                              |
| search tuning                  | Retrieval configuration per language               | yes         | —                                                                                     |
| operation contract             | Name, description and parameters of each operation | yes         | it is instruction content, versioned as such                                          |
| per-profile restriction rules  | Mapping of profile to allowed content              | yes         | applied before ranking                                                                |
| credential verifiers           | Derived verifier per profile                       | yes         | up to two active per profile; never the secret                                        |
| response cap                   | Maximum size per response and per snippet          | yes         | truncation always declared                                                            |
| rate limit per credential      | Cap on queries per window                          | yes         | purpose is to contain loops, not capacity                                             |
| taxonomy glossary              | Vocabulary of the corpus                           | yes         | does not list documents                                                               |


**Relationships:**

- Base Version → Project (N:1)
- Pointer → Base Version (N:1) — the pointer points to exactly one

**Lifecycle:**

- `candidate` → `published` (pointer rewritten) → `retained` (later version published) → `discarded` (left the retention window)
- `candidate` → `retained` directly, when the pointer is pinned
- The version pointed to by the pointer **never** transitions to `discarded`, regardless of the window

---

### Version Pointer

**Description:** The only mutable element of the publication path. One per project and per environment, stored alongside the artifacts.


| Field                 | Description                                   | Required | Constraints                                                |
| --------------------- | --------------------------------------------- | -------- | ---------------------------------------------------------- |
| project               | Which project it belongs to                   | yes      | —                                                          |
| environment           | Which environment this pointer governs        | yes      | distinct environments are only distinct pointers           |
| pointed-to version    | Which version is live                         | yes      | must exist and be retained                                 |
| integrity digest      | Verification of the pointed-to version        | yes      | checked on load by query serving                           |
| publication time      | When this version went live                   | yes      | —                                                          |
| pin                   | Indicates that automatic swaps are suspended  | yes      | read by the worker role, not by the serving role           |


**Relationships:**

- Pointer → Base Version (N:1)
- Project → Pointer (1:N, one per environment)

---

### Profile Credential

**Description:** Identity of a query serving consumer, associated with a profile that determines what content it reaches. In this spec, the source of truth is the profile configuration file described in RF-040; the artifact build copies that content into the artifact without transforming it.


| Field                     | Description                                    | Required | Constraints                                  |
| ------------------------- | ---------------------------------------------- | -------- | -------------------------------------------- |
| profile                   | Profile name                                   | yes      | scoped to one project                        |
| current derived verifier  | Verifier of the secret in use                  | yes      | never the plaintext secret                   |
| previous derived verifier | Verifier of the secret being migrated          | no       | allows rotation without downtime             |
| allowed content           | Reachable target audiences, types and markers  | yes      | applied before ranking                       |
| rate limit                | Cap on queries per window                      | yes      | the purpose is to contain a loop, not capacity |


**Relationships:**

- Profile Credential → Project (N:1)
- Base Version → Profile Credential (1:N) — the verifiers travel inside the artifact

**Lifecycle:**

- `created` (secret shown once) → `active` → `rotating` (two active verifiers) → `active` (previous verifier removed) → `revoked` (removed on publication)

---

### Quarantine Item

**Description:** Record of a document that failed validation. It is the base's quality work queue.


| Field                     | Description                                       | Required    | Constraints                                                    |
| ------------------------- | ------------------------------------------------- | ----------- | -------------------------------------------------------------- |
| project                   | Which project it belongs to                       | yes         | —                                                              |
| identity and language     | The affected pair                                 | conditional | absent when the failure prevents determining the identity      |
| file location             | Where the document is                             | yes         | used when the identity cannot be determined                    |
| reason                    | Specific validation failure                       | yes         | specific and actionable, not generic                           |
| had already been published | Whether a previous valid served version exists   | yes         | determines whether the document keeps being served, marked     |
| since when                | When it entered quarantine                        | yes         | feeds the growth indicator                                     |


**Relationships:**

- Quarantine Item → Document (0..1:1)
- Quarantine Item → Project (N:1)

---

### Work Item

**Description:** Unit of asynchronous processing, durable in the operational store.


| Field                  | Description                               | Required | Constraints                                     |
| ---------------------- | ----------------------------------------- | -------- | ----------------------------------------------- |
| type                   | What work to execute                      | yes      | sync, validate, build artifact, publish         |
| project                | Which project it refers to                | yes      | —                                               |
| state                  | Pending, running, completed, failed       | yes      | —                                               |
| attempts               | How many times it was attempted           | yes      | —                                               |
| last failure reason    | Diagnosis                                 | no       | present when failed                             |


**Lifecycle:**

- `pending` → `running` → `completed`
- `running` → `failed` → `pending` (retry)
- Reprocessing a completed item produces the same result as the original execution

---

## Usage scenarios

### Scenario 1: Onboarding a disorganized legacy base (RF-012, RF-016, RF-017)

**Actor:** Platform administrator
**Precondition:** A product repository exists with accumulated documentation, without standardized metadata

**Main Flow:**

1. The administrator registers the project, providing the repository location, access credential, documentation path and canonical language.
2. The system fetches the repository's complete history.
3. The system walks all documents under the configured path and validates each one against the canonical schema.
4. The valid documents go into the artifact and are published.
5. The invalid ones go into the quarantine queue, each with the specific reason for the failure.
6. The admin panel shows the count of published documents and the quarantine queue.

**Expected Result:** Most documents start answering queries immediately, and quarantine becomes a readable work queue, with actionable reasons, instead of an import error.

**Alternative Flows:**

- *No document passes validation* — publication happens with an empty corpus and the panel makes clear that the base is empty because of validation failure, not because of absent content. The registration is not rolled back.
- *The repository is not reachable* — the registration is recorded with a sync-failure state and the reason; the work queue retries, and immediate sync is available.
- *The documentation path does not exist in the repository* — the registration fails input validation, with a message pointing to the nonexistent path, before any processing.

---

### Scenario 2: Documentation is born with the code and reaches the agent (RF-024, RF-023, RF-027)

**Actor:** Product developer, through their coding assistant
**Precondition:** Project registered and syncing; a new feature has been implemented

**Main Flow:**

1. The developer commits, on the main line of the product repository, the feature's code and the document that describes it, under the configured documentation path.
2. Inbound sync detects the change within the configured interval.
3. The system computes which files changed and resolves them to identity-plus-language pairs.
4. The affected documents are validated; all pass.
5. A new artifact is built, its integrity digest is checked, and the pointer is rewritten.
6. Query serving detects the pointer change and reloads.
7. A user asks about the new feature; the agent searches and answers citing the document.

**Expected Result:** The document reaches the agent without anyone opening the platform. The total time between the commit and the answer is the sum of the sync interval, the artifact build and the pointer read interval.

**Alternative Flows:**

- *The new document does not pass validation* — it goes to quarantine and the rest of the publication proceeds. The new version is published without it; the panel records the quarantine entry and the growth indicator is updated.
- *The pointer is pinned* — the artifact is built and retained as a candidate, the pointer does not change, and the panel increments the count of unpublished candidates.
- *A cross-reference became orphaned because the target fell into quarantine* — per RF-016a, the artifact build **warns and does not block**: the publication report records the orphan reference and the artifact goes out. Note the asymmetry with step 4: the same condition, detected at input, would have sent the document to quarantine.

---

### Scenario 3: Question in vocabulary that diverges from the document (RF-021, RF-022, RF-027)

**Actor:** End user of the product, through the agent
**Precondition:** Base published; the agent read the glossary resource at the start of the session

**Main Flow:**

1. The user asks using business terms that do not appear literally in the documentation.
2. The agent, having the corpus's real vocabulary available through the glossary, rewrites the query in the terms the documentation actually uses.
3. Search applies the language's spelling normalization, morphological handling and synonym expansion before ranking.
4. The relevant documents are returned with a snippet.
5. The agent reads the most relevant document and answers citing identity, title and version.

**Expected Result:** Vocabulary divergence between the question and the documentation does not produce an empty result. This is the number one risk of the whole thesis, and it is the scenario that Slice 0.5 measures before Slice 1 is built.

**Alternative Flows:**

- *Search returns empty anyway* — the agent receives an explicit empty result, not an error, and can rewrite the query or report that there is no documentation on the subject. The event is recorded in the audit and feeds the retrieval evaluation.
- *The question is about content restricted for the user's profile* — the restriction is applied before ranking; the document does not appear, and neither its count nor its score influences the result.

---

### Scenario 4: Version rollback after a bad publication (RF-025, RF-026)

**Actor:** Platform administrator
**Precondition:** A newly published version degraded the agent's answers

**Main Flow:**

1. The administrator identifies, in the panel, the previous good version.
2. Triggers the rollback to that version.
3. The system rewrites the pointer to the retained previous version and records the pin.
4. Query serving reloads on the next pointer read cycle.
5. The panel starts showing that the pointer is pinned and how many candidates have accumulated since then.
6. After fixing the cause in the repository, the administrator releases the pin.
7. The next build swaps the pointer normally.

**Expected Result:** Instant rollback, without a rebuild, and proof against the next repository change — which, without the pin, would silently undo the rollback.

**Alternative Flows:**

- *Many candidates accumulate while the pin is active* — the pointed-to version never leaves the retention window, and the panel flags the accumulation as a condition to resolve.
- *The target version has already left retention* — per RF-026, the rollback to it is refused with an explicit message listing the versions still available. The pointer stays where it was.

---

### Scenario 5: Document removed outside the platform and cited by the agent (RF-018, RF-028, RF-029)

**Actor:** Product developer and, next, the agent
**Precondition:** The agent cited a document in an earlier conversation

**Main Flow:**

1. The developer deletes the document's file directly in the repository and commits the change.
2. Sync detects the removal and resolves, from the repository history, which identity disappeared.
3. The system synthesizes the removal record for that identity — **inside the artifact**, without writing to the repository — with a generated reason that names what happened and at which point in the history.
4. A new artifact is built, containing the removal record.
5. The agent tries to read the previously cited identity.
6. The direct read answers explaining that the document was removed and why.

**Expected Result:** The agent can report that the document no longer exists, instead of hitting a nonexistent-resource error about something it itself stated existed. The identity does not appear in search or in list, and the repository was not changed by the platform.

**Alternative Flows:**

- *The identity was changed manually instead of the file being deleted* — treated as removal of the old identity and creation of the new one: a synthesized removal record for the old one, with a reason indicating the replacement, and the new document validated normally.
- *The artifact is rebuilt from scratch later* — the same synthesized records reappear, because they derive from the repository history and not from accumulated state. Losing the operational store loses no removal record.
- *The removed document was the target of cross-references* — the references keep resolving, because the identity stays reserved. No validation breaks because of the removal.

---

### Scenario 6: Restricted content and distinct profiles (RF-033, RF-034, RF-035)

**Actor:** Two consumers with different profiles
**Precondition:** Base published containing documents for distinct target audiences; two credentials of distinct profiles

**Main Flow:**

1. The broad-profile consumer authenticates at the project endpoint and searches for a term present both in general documents and in restricted documents.
2. The response includes both.
3. The restricted-profile consumer authenticates and searches for the same term.
4. The restriction is applied before ranking.
5. The response includes only the general documents, with a count and scores matching a corpus that does not contain the restricted ones.

**Expected Result:** The existence of the restricted documents cannot be inferred by the profile without access — not from the content, not from the count, not from the relative score.

**Alternative Flows:**

- *Credential from another project* — rejected at the endpoint, because validation happens against the verifiers that came in that project's artifact.
- *Credential in rotation* — both of the profile's active verifiers are accepted during the migration window.

---

### Scenario 7: Measuring the thesis before building the read path (RF-009, RF-010, RF-011)

**Actor:** Technical team, supported by someone who serves users
**Precondition:** Slice 0 completed; real product corpus identified

**Main Flow:**

1. A corpus of 100 to 300 real documents is indexed.
2. Someone who serves users writes 30 to 50 reference questions, without consulting the documentation.
3. For each question, the set of documents that answer it is defined.
4. The measurement runs on the four configurations of crossing the two variables.
5. Recall@5, recall@10 and the corresponding precisions are computed per configuration, aggregated by averaging across questions and also per question.
6. The result is recorded as a dated decision.

**Expected Result:** The decision to build Slice 1 as specified now has a number behind it. The winning tuning becomes Slice 1's default.

**Alternative Flows:**

- *The best configuration falls below 85% recall@5* — Slice 1 does not start as specified. The discussion of hybrid retrieval comes first, and this spec is revised. Important note: the contract of the read operations does not change in this case — retrieval sits behind a named operation precisely so that swapping the internal mechanism is cheap.
- *The glossary produces no measurable gain* — the glossary loses its justification and RF-021 is reassessed before implementation, instead of being built out of inertia.

---

## Non-functional requirements


| ID      | Category        | Requirement |
| ------- | --------------- | ----------- |
| RNF-001 | Performance     | A search query responds within 300 ms at the 95th percentile, and a direct read within 150 ms at the 95th percentile, measured at query serving, for a corpus at the top of the sizing envelope (2,000 indexed files) |
| RNF-002 | Performance     | Latency between committing a change to the repository and its availability to the consumer does not exceed the sum of the configured sync interval, the artifact build time and the pointer read interval (default of approximately 15 s), and this composition is observable in the panel |
| RNF-003 | Capacity        | The system serves the envelope of 200 to 1,000 documents per language per project, 2 to 5 projects per instance, and 100 to 1,000 queries per day, without partitioning the artifact |
| RNF-004 | Capacity        | The publication artifact remains distributable as a single unit, on the order of tens of megabytes per project within the expected envelope. Exceeding 2,000 indexed files per project is the trigger to revisit the retrieval and distribution strategy |
| RNF-005 | Security        | The query serving role has no operational store credential, no repository credential, and no access to the encryption master key. It is the component exposed to content the model influences, and it has no privilege to escalate |
| RNF-006 | Security        | Plaintext secrets are not persisted in any store, configuration file, artifact or log record. Only derived verifiers are stored and distributed |
| RNF-007 | Security        | Per-profile content restriction is applied before ranking, so that neither content, nor count, nor score reveals the existence of a document outside the profile's scope |
| RNF-008 | Security        | Document content is data, never instruction. Indexed content influences search results and nothing else — it does not change operation contracts, profile restrictions or system behavior |
| RNF-009 | Integrity       | Every artifact has its integrity digest verified on load. Intermediate publication state is unobservable by any replica, including under a partial upload to storage |
| RNF-010 | Availability    | Unavailability of the remote repository interrupts the intake of new content, but does not affect query serving, which keeps serving the last published version without touching a repository. Once the connection is restored, sync resumes without intervention |
| RNF-011 | Portability     | The system operates in three hosting modes — single process on the machine, isolated environment on one machine, and orchestrated with a managed store and object storage — with no variation in code or build, only in configuration |
| RNF-012 | Portability     | No essential functionality depends on a specific forge's programmatic interface. Only the repository protocol is used on the critical path, and the total absence of a remote repository is a valid configuration |
| RNF-013 | Observability   | Every query produces a structured audit line sufficient to reconstruct, later, which corpus and which tuning produced an answer |
| RNF-014 | Operability     | Queues that can grow without bound — quarantine, unpublished candidate versions, failed work — have a visible count and growth signaling between publications |
| RNF-015 | Maintainability | Boundaries between roles are verified automatically in continuous integration, not kept by discipline |
| RNF-016 | Licensing       | No secret is embedded in the code, and dependencies have permissive licenses, keeping open the future decision about opening the code |


**Verification of the non-functional requirements.** RNF-001, RNF-002 and RNF-008 have their own success criterion in the Verification table (CS-055, CS-056 and CS-057), and RF-042 exists precisely so that the latency targets are measured instead of presumed. The other non-functional requirements are verified by the criteria of the functional requirements that realize them: RNF-005 by CS-002 and CS-022, RNF-006 by CS-008 and CS-023, RNF-007 by CS-040, RNF-009 by CS-027, RNF-010 by CS-022, RNF-011 by CS-028, RNF-013 by CS-042, RNF-014 by CS-045 and RNF-015 by CS-010.

---

## Verification

Each criterion maps to one or more requirements. Every functional requirement has at least one criterion, with one declared exception: **RF-039 is vacant**, because the requirement it described was moved to Out of scope when RF-013 fixed the platform as read-only against the repository. The identifier is not reused.

Some criteria map to non-functional requirements (CS-055 to CS-057), for the reason given at the end of the non-functional requirements section: a target without a verification instrument is never measured.


| ID     | Requirement     | Criterion | How to Verify |
| ------ | --------------- | --------- | ------------- |
| CS-001 | RF-001          | The same software artifact starts with all roles in one process and with roles separated into distinct processes, with no build difference | Start both topologies from the same image and run the same functional suite on both, with identical results |
| CS-002 | RF-001, RF-038  | The query serving role has no store or repository credential | Inspect the environment of the running process: the variables are absent; and the RF-008 suite fails if the dependency is introduced |
| CS-003 | RF-002          | No role calls another over the network | Automated check in continuous integration; and shutting down the background process in distributed mode causes no connection error in the others, only accumulation in the queue |
| CS-004 | RF-003          | Work survives a crash and is not executed twice | Kill the background process in the middle of an item, restart, and observe the item completed exactly once; start two instances and observe that only one processes |
| CS-005 | RF-004          | Migrations apply from zero and incrementally | Apply over an empty store and over a store at a previous version; both result in the same schema, with no manual step |
| CS-006 | RF-005          | A developer without a language runtime or store installed runs the whole cycle | On a machine that has only the isolation mechanism, run the start, test and validate commands successfully; check that continuous integration invokes these same commands |
| CS-007 | RF-005          | Integration tests use a real store | Absence of an embedded substitute or store simulation in the integration suite |
| CS-008 | RF-006          | The generated secret is never persisted in plaintext | Generate a credential and search for the secret in the store, configuration files, artifacts and logs — no occurrence |
| CS-009 | RF-007          | Restore returns a working instance | On a populated instance: back up, destroy, restore, and observe that the published content and the operational state come back, and that the artifact can be rebuilt from what was restored |
| CS-010 | RF-008          | A boundary violation fails continuous integration | Deliberately introduce a forbidden dependency on a test branch and observe the failure |
| CS-011 | RF-009          | Recall@5, recall@10 and corresponding precision measured on a real corpus, with questions from a third party | Report with values aggregated by averaging across questions, per-question values, a named list of the failures, and evidence that the questions were written by someone who serves users |
| CS-012 | RF-010          | The four configurations are measured and comparable | Report presents the four side by side, with the isolated contribution of each variable |
| CS-013 | RF-011          | A dated record exists of the decision to proceed or revise, with the threshold applied | Versioned decision document, recording the best configuration's recall@5, whether it reached 85%, and which configuration won |
| CS-014 | RF-011a         | The spike does not depend on Slice 1 code, and what crosses over is configuration | The bench runs without project registration, without a publishable artifact and without read operations; the winning tuning is carried to Slice 1 as configuration values |
| CS-015 | RF-013          | The platform does not write to the repository and does not leave the configured path | On a repository with code and documentation, and **with no external change during the cycle**, compare the tree and the history before and after a complete cycle of sync, validation, build and publication: **identical**, with no new point in the history and no changed file |
| CS-016 | RF-014          | Every schema field is validated, including the conditional ones in both directions | Suite with one case per field, covering absent, present and invalid. For the two conditional fields — removal reason and translation sync point — three cases each: required and absent (refusal), forbidden and present (refusal), and the valid path |
| CS-017 | RF-015          | Moving or renaming a file breaks neither reads nor references | Move a document referenced by others, publish, and observe direct read and references still resolving |
| CS-018 | RF-016          | A reference to a removed document resolves; a reference to a nonexistent identity fails | Two cases in the suite, with opposite results |
| CS-019 | RF-017          | An invalid document does not prevent publication of the valid ones | Register a repository with deliberately broken documents and observe the valid ones published and the invalid ones in quarantine, with a specific reason |
| CS-020 | RF-017          | A published document that becomes invalid keeps being served, marked | Publish a valid document; break it through an external change; observe that search still returns it, with the staleness indicator and reason |
| CS-021 | RF-018          | External removal produces a synthesized removal record, with a reason, without intervention and without writing to the repository | Delete a file directly in the repository and change another's identity manually; observe that both identities start answering with a removal explanation and generated reason, that neither answers nonexistent resource, and that the repository tree was not changed |
| CS-022 | RF-019          | Query serving operates without reaching the store or the repository | Run it on an isolated network, with read-only access to artifact storage, and complete the three operations and the glossary resource |
| CS-023 | RF-019          | No plaintext secret in the artifact | Scan the published artifact for known secret patterns and for the secrets generated in the suite — no occurrence |
| CS-024 | RF-020          | Changing an operation's description produces a new version with a reviewable and reversible diff | Change the description, publish, observe the consumer receiving the new contract, roll back and observe it receiving the previous one |
| CS-025 | RF-021          | The glossary reflects the corpus and does not list documents | Compare the published glossary with the corpus's effective taxonomy; confirm the absence of document titles and identities; measure the context cost in the expected order |
| CS-026 | RF-022          | Query and document with distinct morphological forms or spellings find each other | Reference cases from the RF-010 measurement passing: accent variation and morphological variation between question and document |
| CS-027 | RF-023          | No replica observes a half-done publication | Publish repeatedly under continuous querying and verify that every response corresponds to an intact version, with the integrity digest checked on load |
| CS-028 | RF-023          | The same mechanism works in the three storage modes | Run the same publication suite against a local file system, a shared volume and object storage |
| CS-029 | RF-024          | A change committed to the repository reaches the consumer without human action | Commit a new document directly to the repository and observe it answering through the search operation, without anyone opening the admin panel |
| CS-030 | RF-025          | A rollback is not undone by the next repository change | Roll back, commit a new change to the repository, and observe that the pointer stays on the rolled-back version and that the panel shows accumulated candidates |
| CS-031 | RF-026          | The live version is not discarded by retention | With the pointer pinned, generate more candidates than the retention window and observe that the pointed-to artifact remains present and being served |
| CS-032 | RF-027          | Search without an explicit language operates only on the canonical one | Corpus with two languages: search without a language returns only canonical; with an explicit language, only the requested one |
| CS-033 | RF-028          | A document above the cap requires a section instead of truncating | Read a large document and receive a section summary and a section requirement; repeat with a section and receive the content |
| CS-034 | RF-029          | A removed document does not appear in discovery, but answers on direct read | Three calls on the same removed identity: absent in search, absent in list, explained in direct read |
| CS-035 | RF-030          | The staleness indicator appears in the three operations, with a reason | One case per operation, for each of the two reasons |
| CS-036 | RF-031          | An unavailable language returns the canonical one, flagged, never empty | Request a nonexistent language for a document and observe the canonical content with an indication of divergent language |
| CS-037 | RF-032          | Truncation is always declared | Query with a high limit over a large corpus: the response indicates truncation and how many were left out |
| CS-038 | RF-033          | Credential rotation causes no downtime | Publish with two active verifiers, migrate the consumer, publish removing the old one; no query fails during the procedure; the old credential is rejected at the end |
| CS-039 | RF-034          | A query on one project never returns another's content | Two registered bases with distinct content; a query at each endpoint returns only its own; one project's credential is rejected at the other's endpoint |
| CS-040 | RF-035          | A restricted document does not leak through count or score | Query with a restricted profile over a corpus that contains a document outside its scope: absent from the result, and the total count and the scores identical to those of a corpus without the restricted document |
| CS-041 | RF-036          | A consumer in a loop is contained | Exceed the configured limit and observe rejection, followed by recovery after the window |
| CS-042 | RF-037          | Every query is auditable and reconstructible | Run varied queries and confirm that each audit line contains all the expected fields, and that the recorded base version allows retrieving the exact artifact that answered |
| CS-043 | RF-038          | The repository credential cannot be retrieved through the interface | No response from the admin interface contains the credential, not even in masked form; only the worker role accesses the master key |
| CS-044 | RF-040          | Profiles come from the configuration file and reach the artifact intact | Change a profile's allowed content and rate limit in the file, publish, and observe query serving applying the new rules with no other configuration source |
| CS-045 | RF-040          | The panel shows the operational state and does not allow editing content | Go through the expected panels — including the publication report, the work queue with type, state, attempts and failure reason, and the three growth indicators — and confirm that the only writes available are roll back, pin, release and sync |
| CS-046 | RF-041          | The reference client completes the path on its own | Connect, authenticate, read the glossary and run the three operations against a published base, without intervention |
| CS-047 | RF-042          | The rebuild cost is measured on both corpora | Report with the full rebuild time for the real corpus and for the corpus at the top of the envelope |
| CS-048 | RF-016a         | An orphan reference at build time warns and does not block, unlike at input | On the same condition, two opposite cases: a target absent at input sends the document to quarantine; a target that falls into quarantine after input generates a warning in the publication report and the artifact goes out |
| CS-049 | RF-012          | The complete history is fetched at registration, not only the current state | After registration, reconstruct the diff between two old points in the history and resolve the identity of a document deleted before registration |
| CS-050 | RF-012          | Registration with invalid input fails at input, with a specific cause | Three cases: unreachable repository, rejected credential and nonexistent documentation path; each refused with a message that names the cause, without creating a project |
| CS-051 | RF-012          | A registered project syncs without external exposure | Register a project whose repository is on an internal network, with no public endpoint of the platform, and observe a new change being detected within the configured interval |
| CS-052 | RF-026          | A rollback to a version outside retention is refused, without moving the pointer | Try to roll back to an already discarded version and observe a refusal that lists the available versions, with the pointer unchanged |
| CS-053 | RF-022          | Synonyms are expanded in the query, not incorporated into the index | Add a synonym to the configuration and observe the effect on search **without** rebuilding the index; confirm that the index does not contain the synonym terms |
| CS-054 | RF-022          | Languages occupy separate index partitions | Inspect the artifact of a corpus with two languages and confirm one partition per language, with independent corpus statistics |
| CS-055 | RNF-001, RF-042 | The latency targets are measured, not presumed | RF-042 report with search and direct-read percentiles, on the real corpus and on the corpus at the top of the envelope, compared with the RNF-001 targets |
| CS-056 | RNF-002, RF-040 | End-to-end latency is observable and decomposable | Commit a change to the repository and retrieve, in the panel, the three times that make up the latency until availability to the consumer |
| CS-057 | RNF-008         | Document content does not change system behavior | Publish documents whose body and metadata contain text that imitates instructions, operation contracts and profile rules; confirm that the exposed contract, the per-profile restrictions and the behavior of the operations remain those of the artifact |
| CS-058 | RF-001          | The migrate role runs and terminates | Start the process with only the migrate role and observe termination with a success exit code after applying the pending migrations |


---

## Risks


| Risk | Consequence | Mitigation in this spec |
| ---- | ----------- | ----------------------- |
| The lexical retrieval thesis does not hold on a real corpus | Slice 1, as specified, delivers an agent that does not find the right document | Slice 0.5 measures before building, with an explicit gate of recall@5 ≥ 85% (RF-011). If the gate fails, the spec is revised, not worked around. The operations' contract does not change: retrieval sits behind a named operation precisely so that swapping the internal mechanism is cheap |
| The taxonomy glossary produces no measurable gain | A layer is built out of inertia, costing context with no return | RF-010 isolates the variable; with no gain, RF-021 is reassessed before implementation |
| The real product corpus is not available when Slice 0.5 starts | The measurement slips | Accepted: the schedule slips. A synthetic corpus is no substitute, because it would invalidate the reference questions |
| There is no one who serves users available to write the questions | The measurement slips | Accepted. Replacing that person with whoever wrote the documentation cancels the vocabulary divergence under test and measures the wrong thing |
| Full artifact rebuild becomes expensive at the top of the envelope | Content intake latency grows until it no longer meets RNF-002 | RF-042 measures the cost on both corpora. The decision about incremental rebuild is taken with the number in hand, and not before |
| Queues grow silently — quarantine, candidate versions, orphan references, failed work | The base degrades without anyone noticing | RNF-014 and RF-040: visible count and growth signaling between publications; orphan references enter the same regime (RF-016a) |
| Document content tries to behave as instruction | The contract exposed to the agent or the per-profile restriction are subverted by the indexed content itself | RNF-005 (the serving role has no privilege to escalate) and RNF-008, verified by CS-002, CS-022 and CS-057 |
| Profile credential rotation and revocation take the time of a publication | A compromised credential stays valid until the next publication | Accepted and explicit consequence of RF-033. Two active verifiers per profile allow rotation without downtime |
| Indexing and glossary work is done twice — in the spike and in production | Rework | Cost accepted in RF-011a: it is what keeps Slice 0.5 cheap and free of a circular dependency on Slice 1 |
| Slice 1 has real content in a single language | The tuning of a second language is done without a corpus to measure | The multi-language structures are built and tested with synthetic content; adding a language later requires no schema or artifact migration |


---

## Assumptions and dependencies

### Assumptions

- **The platform is read-only against the repository in this spec** (RF-013). It is the most consequential structural decision of the three slices, and it is worth recording what it costs: the atomic publish-and-push invariant from the source survey — the local repository is never ahead of the remote — **does not apply here**, because there is no write that could get ahead of anything. It comes in together with the write path, in Slice 2. Meanwhile, synthesized removal records live only in the artifact, derived from the repository history.
- **The retrieval thesis from the previous research will be validated by Slice 0.5 before Slice 1 is built.** If it fails, this spec is revised, not worked around.
- **The spike runs on a disposable bench** (RF-011a). Only the winning tuning configuration crosses over to Slice 1; the code does not. Part of the indexing work is therefore redone, which is accepted.
- **A real product repository exists, with usable documentation**, which serves at the same time as the spike's corpus and as the first registered project. If it is not available when Slice 0.5 starts, the schedule slips — the corpus cannot be replaced by a synthetic one without invalidating the reference questions.
- **Someone who serves users is available to write the reference questions.** Questions written by whoever wrote the documentation measure the wrong thing, because they cancel precisely the vocabulary divergence under test.
- **Slice 1 has real content in a single language (Brazilian Portuguese).** The multi-language structures — composite key, index partition per language, per-language tuning, language fallback and outdated-translation indicator — are built and tested with synthetic content in a second language. The decision avoids tuning a language without a corpus to measure, and keeps the structure ready: adding a language later requires no schema or artifact migration.
- **There is no product agent ready to consume the base today.** That is why RF-041 delivers a reference client. When the real agent exists, it replaces the reference client as the production consumer, with no change to the contract.
- **The product agent remains responsible for its own loop, prompt and model.** The platform delivers knowledge; nothing of the agent's runtime lives in it.
- **Product action operations — issue, cancel, change — remain in the product**, executed with the logged-in user's token. Making the platform an intermediary of actions would turn it into the product's security boundary, which is explicitly outside its function.
- **No business metaspecs, technical metaspecs or Constitution exist in this project at the time of this spec.** It was not validated against those documents because they do not exist; if they are created, this spec must be reconciled with them.
- **The repository where this spec lives has no commit history.** That is why no feature branch was created — creating one on a HEAD with no commits would remove the current branch instead of branching. Versioning of this spec starts when the repository has its first commit.
- **The licensing decision remains deferred.** Until it is taken, no secret is embedded in the code and dependencies have permissive licenses.

### Dependencies

- **Documentation repository of a real product, reachable by the platform.** Without it, neither Slice 0.5 nor Slice 1 has anything to process. If it is on an internal network, sync by periodic polling is the expected mode and requires no exposure of the platform.
- **Environment isolation mechanism on the development machine and in continuous integration** — the technology is fixed in the inherited constraints table. It is the only machine dependency.
- **Storage for artifacts**, in one of the three modes: file system, shared volume or object storage. The choice is about hosting, not code.
- **A person who serves users, for the Slice 0.5 reference questions.** Unavailability postpones the measurement; replacing them with whoever wrote the documentation invalidates the result.
- **No dependency on a forge's programmatic interface on the critical path.** Forge unavailability interrupts the intake of new content and does not affect query serving.

---

## Out of scope

**Deferred to later slices, with the target slice indicated:**

- **Any and every write path from the platform to the repository.** *Slice 2.* In this spec the platform clones, fetches updates and reads; it does not commit, does not push and does not change files (RF-013). Coming in together with writing, in Slice 2:
  - the **atomic publish-and-push invariant** from the source survey — fetch, check for conflict, commit, push, and revert the local commit if the push fails — and its consequence, that the local repository is never ahead of the remote and every intake is a fast-forward;
  - the accepted consequence of that invariant, that **nothing is published while the forge is unavailable** — which does not affect query serving, which keeps serving the last published version;
  - the **marker that prevents the platform's commit from triggering the product's build pipeline** (was RF-039, now vacant), and the project field that configures it;
  - the **persistence in the repository of synthesized removal records**, which in this spec live only in the artifact.
- **Authoring in the platform** — editor, draft in the operational store, autosave, grouping of edits into one unit of change, concurrency control by starting point, real-time notification, and conflict resolution with diff, rebase and discard. *Slice 2.* In this spec, the only way to change content is to commit directly to the repository, outside the platform.
- **Review state machine** — submission, review, return, approval, section-anchored comments and reviewer roles. *Slice 3.* Auto-publication of external changes (RF-024) exists precisely because that machine does not exist yet, and will remain in force after it exists.
- **Queue of outdated translations as a workflow** — the *detection* and *signaling* of outdated translation are in scope (RF-030); the workflow to resolve them is not. *Slice 3.*
- **Schema version migration generated as a reviewable unit of change** — depends on the review state machine. *Slice 3.* In this spec, the canonical schema is the initial version and there is no migration to run.
- **Search tuning interface and query test screen over an in-memory candidate artifact** — tuning *travels in the artifact* in this spec (RF-022), but it is defined by configuration, not by interface. *Slice 4.*
- **Configuration interface for the operations' contract and an experimentation environment** — the contract travels in the artifact (RF-020), but it is defined by configuration. *Slice 4.*
- **Multiple environments and promotion between them** — the per-environment pointer *structure* exists (RF-023), but only one environment is operated. *Slice 4.*
- **Complete identity and access management** — profiles, invitations, granular permissions, local administrator authentication and a browsable audit log. *Slice 5.* In this spec, a single administrator via environment variable and profile credentials in a configuration file containing only derived verifiers.
- **Continuous evaluation and quality feedback** — positive and negative user feedback, continuous measurement of precision and recall, and a versioned set of reference questions. *Slice 6.* The one-off measurement of Slice 0.5 is a spike, not an evaluation system.

**Outside the product, in any slice:**

- **Intermediation of product operations.** The operations that change product state remain in it, executed with the logged-in user's token. The platform is only knowledge.
- **Agent runtime.** Decision loop, prompt and model live in the product.
- **Replacing the forge.** The platform does not open merge requests, does not manage feature branches and does not do code review.
- **Multi-tenant operation for external customers.** One instance serves several bases of the same organization.
- **Binary content in documents.** Diagrams are text and data is a table. The product repository does not bloat indefinitely, and the model does not consume screenshots anyway.
- **Cryptographic signing of artifacts.** The system is single-tenant and both ends are controlled; the real threat is partial upload and corruption, covered by the integrity digest.
- **Incremental artifact rebuild.** RF-042 measures the cost of the full rebuild; building the incremental one before that number would be real complexity for a gain that possibly does not exist.
- **Vector or hybrid retrieval.** Out of the scope of this spec by decision of the previous research. If Slice 0.5 fails the thesis, it enters discussion **before** Slice 1 — and, even then, behind the same named operation, with no change to the contract exposed to the agent.

