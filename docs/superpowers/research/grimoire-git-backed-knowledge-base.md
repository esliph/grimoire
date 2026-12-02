---
title: "Grimoire — git-backed knowledge base platform for an AI agent"
subtitle: "Architectural survey — complete design, ready for the formal specification of Slices 0+1"
type: research
status: draft
audience: [engineering, architecture, product]
tags: [grimoire, knowledge-base, agents, mcp, git, docker, architecture, modulith, markdown, frontmatter, fts5]
version: 2
last_updated: 2026-09-09
related_docs: [ai-assistant-markdown-docs-without-rag]
---

# Grimoire — git-backed knowledge base platform for an AI agent

> **Origin:** this survey is the practical continuation of [`ai-assistant-markdown-docs-without-rag.md`](./ai-assistant-markdown-docs-without-rag.md). That document answered *"which knowledge architecture to use"* (answer: curated context + agentic lexical search, without vector RAG). This one answers *"where that knowledge base lives and who maintains it"*.
>
> **Name and organization:** the platform is called **Grimoire** and lives in the [`esliph`](https://github.com/esliph) organization, in the repository `github.com/esliph/grimoire`.
>
> **Status:** **architectural design complete.** Sections A, B, C and D validated with the project owner. The context gaps from v1 are closed. The next step is implementation — no longer design.

---

## TL;DR

**Grimoire** is a platform separate from the product, self-hostable, that is the **complete workspace for maintaining the knowledge base** — used both by the technical team and by non-technical support — and that exposes the base to the AI agent through a **read-only MCP**.

Underneath, **git is the publication substrate**, with the local repository being authoritative and GitHub/GitLab/Gitea/none as an optional remote. Nobody needs to know git exists to use the platform.

Six decisions structure everything:

1. **Git-backed with authoring in the UI** — a doc is born together with the code via Claude Code *or* is written in the platform by someone from support; both paths converge on the same repository and the same publication. The first **publishes on its own**, because a commit on the product's `main` has already gone through the product's code review; the second goes through the review state machine.
2. **Multi-project, single-tenant** — one instance hosts N bases (one per product/repo), all from the same organization. The Prometheus model.
3. **Modulith with execution roles** — one codebase, four roles (`api`, `worker`, `serving`, `migrate`), topology defined by configuration. They are not microservices.
4. **Atomic publication and push** — the local repository is never ahead of the remote, which makes branch divergence impossible by construction.
5. **The publication artifact is self-contained** — content, index, search tuning, MCP contract and access rules travel together in an immutable version. `serving` does not talk to Postgres or git; not even for `read_doc`.
6. **Grimoire is knowledge only** — the *action* tools (issue an invoice, cancel an order) stay in the product, called with the logged-in user's token, as the previous research recommends. Making the platform the action gateway would turn it into the product's security boundary.

---

## 1. Locked product decisions

### Structural decisions

| # | Decision | Choice | Discarded alternatives |
|---|---|---|---|
| 1 | Source of truth for the docs | **Git-backed, authoring in the UI** | Postgres as truth; git only indexed; hybrid by doc type |
| 2 | Tenancy | **Multi-project, single-tenant** | One base per instance; multi-tenant SaaS |
| 3 | Auth for MCP consumption | **Per-profile credential, validated in the artifact**, server-side filter | User JWT via JWKS (future evolution); token issued by `api`; no filter in serving |
| 4 | Stack | **TypeScript/Node** | Python + FastMCP; .NET |
| 5 | Concurrency on the same document | **Isolated editing + notification on commit** | CRDT/Yjs; pessimistic lock; live sync with per-section merge |
| 6 | Frontmatter schema | **Canonical, versioned with the platform** | Customizable per project |
| 7 | Desired advanced settings | **Search tuning; configurable MCP contract; versioned publication with rollback** | Per-project schema |
| 8 | Development | **Docker-first** — the whole cycle in a container | Installation on the host |
| 9 | Hosting (for whoever uses it) | **User's choice:** local on the host, docker, self-hosted, cloud | Single mode |

### Document model

| # | Decision | Choice | Consequence |
|---|---|---|---|
| 10 | Stable document key | **Frontmatter `id`, immutable**; the path is only a location | Moving or renaming does not break `read_doc` or `related_docs`. The lint guarantees uniqueness and forbids changing the `id`. The worker keeps an `id ↔ path` map. |
| 11 | Languages | **Multi-language**, composite key `(id, lang)` | Identical `id` across translations, so `related_docs` is language-independent. |
| 12 | Canonical language | **pt-BR is the source; the others are translations** | A new state is born: *stale translation*. Detected by commit comparison, exposed as a work queue just like quarantine. |
| 13 | Deletion | **Tombstone in git** (`status: deleted`) | The `id` stays reserved and `read_doc` explains that the doc was removed, instead of returning 404 to a citation the agent has already made. Deletion by an external commit (`git rm`, or an `id` changed by hand) makes the worker **synthesize** the tombstone — no `id` disappears without explanation. |
| 14 | Attachments and images | **No binaries** — text diagrams (Mermaid) and tables | The product repo does not bloat forever, and the model does not consume screenshots anyway. |
| 15 | Canonical schema upgrade | **`schema_version` in the doc + migration generated as a publishable Change** | Reuses the state machine from Section B: the migration has a diff, a reviewer, a commit, rollback and audit. The Change necessarily covers **all languages** of each affected `id`, so a `schema_version` diverging across languages can only come from an external commit — and then the quarantine is per `(id, lang)`, never for the whole `id`. |

### Lifecycle and operation

| # | Decision | Choice | Consequence |
|---|---|---|---|
| 16 | Publication of an external commit | **Auto-publishes**; rollback writes a **pin** that suspends auto-publication | A commit on the product's `main` has already gone through the product's code review — a second approval in the platform would be redundant, and the lint with quarantine already protects against an invalid doc. The pin prevents the next `fetch` from silently undoing a rollback. |
| 17 | Quarantine of an already published doc | **Keeps the last valid version in the artifact**, marked as outdated | The same philosophy accepted for stale translations: old valid information is better than silence. It is what makes quarantine actually non-disruptive, which has been its purpose since onboarding. |
| 18 | Admin authentication | **Local (email/password)** | Self-contained: works on a private network and in local mode without depending on an IdP. |
| 19 | Licensing | **Decision postponed, door left open** | No embedded secrets, dependencies with permissive licenses. |

### Sizing envelope

Numbers that calibrate the design (~12-month horizon):

| Dimension | Value | What it decides |
|---|---|---|
| Documents per project | **200 to 1,000 per language** | With two languages: **400 to 2,000 indexed files** |
| Projects per instance | **2 to 5** | Multi-project is a real requirement, not preparation; one MCP endpoint per project |
| MCP queries per day | **~100 to 1,000** | One or two `serving` replicas; audit to stdout is trivially sufficient; the rate limit exists against an agent in a loop, not for capacity |
| Index artifact | **~50 MB per project** | Distributable without sharding, including to another network |

**Unit of the hybrid search trigger.** The source research speaks of "~1–2 thousand docs". Here that is read as **indexed files**, because that is what the index and the artifact see, and the single trigger used throughout this document is **2,000 indexed files**.

The consequence is uncomfortable and worth stating clearly: **at the top of the envelope you are touching the trigger, not below it.** That does not change the design — retrieval is behind a tool precisely so that swapping it is cheap — but it makes the validation spike non-optional.

### Three decisions that reversed earlier designs

**A complete workspace kills the Merge Request as a workflow.** The first version of the design delegated approval to the GitLab MR — which saved the entire state machine. Since non-technical support needs to do everything inside the platform, and the platform needs to be forge-agnostic, the review state machine **comes back inside**. That is real work that went into the estimate. It was the price of a non-technical audience; there is no shortcut.

In exchange, a simplification fell into our lap: without depending on the forge API for anything essential, local git becomes authoritative and forge agnosticism comes for free (see [Section C](#section-c--forge-agnostic-git-sync)).

**Versioned publication with rollback promoted `serving` to a requirement.** In the first round, separating serving from admin was an optional evolution ("do it when you have 3 products"). Since serving needs to point to an **immutable version** of the knowledge base instead of a branch, the separation became a day-1 requirement.

**The document manifest had the wrong role.** The previous research describes a manifest with one line per document in the system prompt, as a "cheap index". With the real envelope it would cost from **~10k to over 40k tokens**, depending on where in the envelope you are. But the underlying problem was not size — and it is important not to hang the argument on the worst case: **discovery is already solved by `search_docs`.** The manifest was therefore reformulated as a **taxonomy glossary** (see [Section D](#two-layer-discovery)) — it now costs ~500 tokens at any point of the envelope and does a job nobody was doing: handing the model the corpus's real vocabulary.

---

## 2. Scope — what the platform is and what it is not

**It is:**

- An authoring and review workspace for Markdown+frontmatter documents, usable by non-technical people
- Registration and sync of N knowledge base repositories
- Schema validation with quarantine of invalid documents
- A lexical search index (BM25) published as a versioned, self-contained artifact
- A **read-only** MCP server for the product's agent
- Management of access profiles — to the admin and to the content

**It is not:**

- The product's action gateway (that stays in the product, with the user's token)
- A replacement for the forge — it does not open MRs, does not manage feature branches, does not do code review of code
- A multi-tenant platform for external customers
- The agent runtime — the agent loop, the prompt and the model live in the product

---

## Section A — Execution topology

### One codebase, four roles

Modules with an explicit boundary and a single entrypoint that reads `ROLES` and decides what to start.

| Role | Responsibility | Needs git? | Scale |
|---|---|---|---|
| `api` | REST + notification SSE + serves the admin (SPA) | no | 1..N, stateless |
| `worker` | git sync, lint, index build, publication | **yes** | singleton (lock in Postgres) |
| `serving` | MCP HTTP: `search_docs`, `read_doc`, `list_docs` | **no** | 1..N, stateless |
| `migrate` | schema migrations; runs and exits | no | job |

`ROLES=all` in one process for local mode. The production compose starts `api`, `worker` and `serving` separately. **Same image, same build** — topology is configuration, not a code branch.

```mermaid
graph LR
  subgraph "local mode: ROLES=all"
    A1[one process]
  end
  subgraph "production mode"
    A2[api x N] --- W2[worker x 1] --- S2[serving x N]
  end
  A1 -.same image.- A2
```

### The rule that holds the modulith up

**Modules communicate through internal interfaces, never over HTTP among themselves.** If `api` needed to call `worker` over the network, `all` mode would become a lie. Asynchronous work goes to a **Postgres table queue**, which behaves the same in both modes.

### Why microservices were discarded

This was evaluated on request. They are contraindicated here, and the reason is the hosting requirement: if the user can run "local on the host", you cannot require them to start six processes and a message broker. The modulith with roles delivers the real value of microservices — **explicit architectural boundaries and independent scaling profiles** — without distributed operation.

### Why `serving` is separate even though it is small

Three concrete reasons, none of them aesthetic:

1. **It has no git credential.** It is the only component exposed to content the model influences; keeping it unable to touch the repository removes the worst possible privilege escalation.
2. **Opposite load profile** to the admin — heavy, predictable, cacheable reads. Replicas are cheap precisely because they are stateless.
3. **It can run right next to the product**, including on another network, consuming only the published index artifact.

Section D turns item 3 from an intention into a guarantee: `serving` has no database or git credential, and validates client credentials with material that comes in the artifact itself. There is nothing for it to reach.

### Hosting modes

| Mode | How it starts | Postgres | Index artifact |
|---|---|---|---|
| Local on the host | `node dist/main.js` with `ROLES=all` | local instance or single container | directory on disk |
| Docker (default) | `docker compose up` | compose container | shared volume |
| Self-hosted / cloud | image + orchestrator | managed (RDS, Neon…) | S3-compatible bucket |

**A single hard requirement in all of them: Postgres.** SQLite will not be offered as an alternative operational store — it would double the test surface to save one container. SQLite does appear in the project, but in another role (Sections B and D).

### Docker-first development

- `devcontainer.json` + `compose.dev.yml`: Node in a container with hot-reload, Postgres, and optional MinIO to exercise the S3 path
- Nothing installed on the host besides Docker. `make dev`, `make test`, `make lint` are wrappers around `docker compose run`
- Integration tests start a real Postgres via Testcontainers — no database mocks, no SQLite pretending to be Postgres
- CI runs exactly the same commands

---

## Section B — Document state and lifecycle

### Three stores, distinct roles

| Store | Holds | Precious? |
|---|---|---|
| **Git** (embedded repo per project, on a volume) | **published** content + history, authorship, diff | yes — backup |
| **Postgres** | projects, users/roles, drafts, reviews, comments, job queue, audit log, knowledge base versions, settings | yes — backup |
| **SQLite/FTS5** | index artifact, one file per published version | no — disposable and rebuildable |

Git **never** holds a draft. A draft is a row in Postgres. If Postgres dies, you lose reviews in progress, not the knowledge base.

### Document identity: `(id, lang)`

The stable key is the **frontmatter `id`**, not the path. That has four consequences that run through the rest of the design:

1. **`related_docs` and `related_actions` become verifiable references.** The lint resolves each cited `id`; a broken link is a validation error at submission time, not a discovery in production.
2. **The Section B notification gains a step.** The git diff delivers paths; the worker resolves `path → (id, lang)` before looking for affected drafts.
3. **The worker keeps the `id ↔ path` map** and treats "someone changed the `id` by hand in the repo" as delete + create — the only path by which an `id` can change.
4. **`id` is language-independent.** A cross-reference does not need to know in which language it will be read; `serving` resolves the language at serving time.

### The canonical schema, in one place

| Field | Role |
|---|---|
| `id` | logical identity, immutable |
| `lang` | language; forms the key together with `id` |
| `schema_version` | version of the canonical schema this doc follows |
| `status` | `active` \| `deleted` (tombstone) |
| `type` | `action` \| `entity` \| `concept` \| `guide` \| `faq` |
| `title` | title |
| `summary` | **one-line description** — it is what `list_docs` returns; it does not go into the glossary, which is taxonomy and does not list documents |
| `audience` | profiles the doc is intended for; feeds the server-side filter |
| `tags` | curated free vocabulary; feeds search and the glossary |
| `entities` | domain entities cited |
| `related_docs` | `id`s of related documents |
| `related_actions` | `id`s of documents with `type: action` |
| `version` | content version |
| `last_updated` | date of the last change |
| `translation_of` | commit of the canonical doc at which this translation was synced (only in a non-canonical doc) |

Two explicit notes, because both things diverge from the source research and the divergence should not stay silent:

- **`related_actions` are documents, not product actions.** The platform is knowledge only and does not know the product's action catalog — it would have nothing to validate against. They are references to documents of `type: action`, and that is what makes the lint implementable.
- **The `permissions` field from the source research does not exist here.** The per-profile filter is derived from `audience`, `type` and `tags`. Keeping a parallel `permissions` would create two sources of truth for content authorization.

### The unit of review is the set, not the file

Renaming a concept touches five documents. If review were per file, the reviewer would approve five pieces of a change that only makes sense as a whole.

There is therefore the **Change** (change request): a grouping of 1..N document edits, with a title, a description, an author and a single state.

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> in_review: submit (blocking lint)
  in_review --> returned: comments
  returned --> draft
  in_review --> approved
  approved --> published: atomic commit + push
  published --> [*]
```

Publishing a Change produces **one commit**: message = the Change's title, author = whoever wrote it, co-author = whoever approved it. The git history stays readable for whoever comes later, and the platform's audit log points to the SHA.

**This state machine is not the only path to a published version.** It governs authoring *inside* the platform. An external commit on `main` publishes on its own, without going through it — see [External commit publishes on its own](#external-commit-publishes-on-its-own). The gate both paths share is the lint, not the review.

The `schema_version` migration (decision 15) comes in through this same door: when a platform version that changes the canonical schema is deployed, the worker generates a Change with the migration diff for all affected docs. Someone reviews and publishes. An upgrade never silently drops 900 docs into quarantine.

### Concurrency: `base_commit` on every edit

Every edit carries the commit it started from. **Nothing is compared by timestamp.**

On publication, if the file on `main` has moved past the `base_commit`, it is a conflict and the publication **stops**. It does not overwrite, it does not do "last write wins".

Resolution uses an asymmetry that eliminates most false conflicts:

- **Frontmatter:** **key-by-key** merge (it is structured YAML, not text). Two reviewers touching `tags` and `last_updated` do not conflict.
- **Body:** textual three-way merge (`diff3`) between the base, your text and the current one. Only what actually overlaps becomes a conflict.

If the auto-merge fails, a side-by-side resolution UI. Never a silent, wrong merge.

### Notification on commit

The worker, on detecting a new commit on `main` — whether it comes from the platform itself **or** from the remote (Claude Code committed to the product repo):

1. computes the paths that changed in the diff and resolves them to `(id, lang)`;
2. looks in Postgres for active edits on those documents with an earlier `base_commit`;
3. emits a `NOTIFY` with the event.

Each `api` replica listens to the `NOTIFY` and forwards it over **SSE** to the affected user's sessions. That solves for free the case of two tabs of the same user, or the same user on different machines — with no mechanism dedicated to it.

Event payload: `{ project, id, lang, path, from_commit, to_commit, author, conflicts_with_your_draft }`.

A banner in the editor, with three actions — the middle one is the one that matters:

- **View diff** — what changed between your base and the current one
- **Rebase** — three-way merge of your text onto the new base, keeping what you wrote
- **Discard my text** — start over from the current one

> **Design note:** for the server to know *whom to notify*, the draft in progress has to live on the server, not only in the browser. Each draft is a record per `user + document + base_commit`. Bonus: it survives closing the browser, and the platform can show "you have 3 unpublished drafts".

### A stale translation is a state, not a warning

With pt-BR canonical, the platform compares `translation_of` — the commit at which the translation was synced — with the original's current commit. A divergence marks the translation as stale. It **keeps being served**, because old information is better than silence, and it enters a visible work queue, exactly like quarantine.

For the agent to know about it, the language fallback from Section D is not enough — that one signals a *nonexistent* language, and a stale translation does exist. That is why the tool contract carries its own `stale` field, and it serves both cases of valid but old content: an out-of-sync translation and a quarantined document served at its last valid version (decision 17).

### Lint as a gate

Frontmatter validation against the canonical schema runs **on autosave** (fast, does not block typing) and is **blocking on submission**: a Change with invalid frontmatter does not enter review.

Beyond the schema, the lint checks: uniqueness of `(id, lang)`, immutability of the `id`, resolvability of each `related_docs`/`related_actions`, and a recognized `schema_version`. A tombstone **counts as a resolvable reference** — the `id` remains reserved, and pointing to a removed doc is useful information, not an error.

**Referential integrity is checked twice, at different moments.** The lint at submission validates against the set the author sees. But the published set only closes at **artifact build**, and that is where a reference may have become orphaned through a path the author did not control — an external commit removed the target, or the target fell into quarantine. At build time, an orphaned reference **warns and does not block**: it is recorded in the publication report and the artifact goes out. Blocking there would mean an external commit on one document could hold up the publication of all the others, which is exactly what quarantine exists to prevent.

That is how the previous research's goal of "100% of the docs pass the lint" stops depending on human discipline.

---

## Section C — Forge-agnostic git sync

### Local git is authoritative; the forge is a remote

Each project has a complete repository on the `worker`'s volume. The whole cycle — commit, diff, blame, merge, publication — uses only the **plain git protocol** (`fetch`/`push` over HTTPS or SSH). No forge API call on the critical path.

That is why agnosticism comes for free: GitHub, self-hosted GitLab, Bitbucket, Gitea or **no remote** are the same code. There is an optional `ForgeProvider`, but only for conveniences — a "view commit on GitLab" link, webhook registration. The default provider is `generic-git` and talks to no API at all.

### The invariant that eliminates divergence

**Publication and push are atomic.** Publishing a Change is: `fetch` → check for conflict → commit → `push`. If the push fails, the publication fails and the local commit is reverted.

Consequence: **the local repository is never ahead of the remote.** Branch divergence stops being possible by construction, and every incoming `fetch` is always a fast-forward. That erases the most annoying category of bug in this kind of system — local `main` and remote `main` disagreeing and nobody knowing which one counts.

**The price, explicit and accepted:** with a remote configured and unavailable, **nothing is published**. Acceptable because the knowledge base is not on the runtime critical path — `serving` keeps serving the last published version without touching git. A forge outage delays authoring; it does not take down the agent.

If the push is rejected because someone committed between the `fetch` and the `push`, the worker repeats the cycle once with the new head. If the conflict reappears, it goes to the resolution UI. The worker is a singleton with a lock in Postgres, so internal publications serialize; only an external commit competes.

### Inbound: polling as the default, webhook as an optimization

| Trigger | Latency | When |
|---|---|---|
| **Polling** (`git fetch` every N s, configurable) | seconds to minutes | **default** — works on a private network, behind NAT, without a public endpoint |
| Forge webhook | immediate | optional, when the platform is reachable and the provider supports it |
| "Sync now" in the admin | immediate | always available |

Polling is the default because the reference GitLab is on an internal network IP (`192.168.2.19`). A webhook would require exposing the platform; polling requires nothing.

Every inbound commit goes through the Section B pipeline: path diff → resolution to `(id, lang)` → notification to whoever has an affected draft → index rebuild → publication.

### External commit publishes on its own

This is the most important write path in the system, and the **only** one in Slice 1, where the admin is read-only: Claude Code commits the doc together with the code, in the product repo.

An external commit on `main` triggers artifact build and pointer-flip **automatically**. It does not go through the review state machine, and that is deliberate: a commit on the product's `main` **has already gone through the product's code review**. Requiring a second approval in the platform would be redundant with the process the technical team already has, and would turn the central promise of the design — "the doc is born together with the code" — into "the doc is born together with the code and waits for someone to click".

The gate that survives is the lint, and it is enough because **the granularity of failure is the document, not the publication**: a doc that does not pass goes to quarantine and the others publish.

**The pin.** Auto-publication creates a problem that needs an explicit answer: rollback rewrites the pointer, but `main` still has the new content — so the next `fetch` would silently undo the rollback. That is why **rollback writes a pin** on the pointer. With a pin, the worker keeps syncing, linting, notifying and building candidate artifacts, but **does not swap the pointer** until someone releases it. The admin shows "pointer pinned at version N; there are 3 candidate versions".

One flag solves both: rollback can no longer be reverted by the next commit, and the operator never loses control of which version is live.

### Quarantine is not only an onboarding thing

A document valid in version N may become invalid in N+1 — an external commit broke the frontmatter, or changed the `schema_version` of only one language. (A migration done by the platform does not produce that state: the Change from decision 15 covers all languages of each `id`.)

In that case, the artifact **keeps the last valid version** of the document, marked with `stale`. The doc remains searchable and readable; the agent is warned that it may be old. It is the same decision already made for stale translations, and it is what makes quarantine keep the promise it has had since onboarding: **never be disruptive**.

The price, explicit: the artifact may now serve content that does not match the current `main`. What makes that acceptable is visibility — the quarantined version appears in the admin with the reason, enters the work queue and counts in the metric.

**External deletion does not escape either.** A `git rm` of a doc, or an `id` changed by hand in the frontmatter, makes the worker **synthesize a tombstone** for the `id` that disappeared. Without that, the external commit would break decision 13 and return the 404 it exists to eliminate.

### The knowledge base lives inside the product repo

The project configures `docs_path` (e.g. `docs/grimoire/`). Grimoire only reads and writes there — which enables the central scenario of the previous research: **the doc is born together with the code, in the same repository, written by Claude Code**.

Two precautions this imposes:

- **Configurable `[skip ci]` in the commit message** — publishing a doc must not trigger the product's build pipeline
- **Strict scope** — the platform never touches a file outside `docs_path`, and that is a tested assertion, not a convention

### Onboarding a legacy base cannot get stuck

When registering a project: full clone (history is needed for diff and rebase), scan of `*.md` under `docs_path`, lint of everything.

A document that does not pass goes into **quarantine**: it appears in the admin with the reason ("no frontmatter", "invalid `type`", "duplicate `(id, lang)`", "`related_docs` points to a nonexistent id"), stays out of the index and the MCP, and **does not block the others**. You register a repo with 200 messy docs, 160 come in working, and the quarantine becomes the work queue.

### Credentials

Token or deploy key per project, encrypted in Postgres (envelope encryption, master key in an environment variable). **Only the `worker` decrypts.** It is never returned by the API, not even masked — once saved, it can only be replaced.

That reinforces Section A: `api` and `serving` have no access to the master key. The component exposed to the model does not even have the possibility of touching the repository.

---

## Section D — Serving layer

### The central hypothesis, validated — for a stronger reason than expected

v1 of this survey raised the hypothesis of **embedding all the serving configuration inside the index artifact**, justifying it by independence from Postgres and by rollback.

The hypothesis holds, but the decisive argument is a different one: **a tool description is prompt content.** The previous research measures the effect of that — selection accuracy collapsing to 13.62% in a large registry without mitigation, and the golden rule that "if a human engineer does not know which tool to use, the model will not know either". If the text that describes `search_docs` is prompt, it deserves exactly the discipline a document has: a reviewable diff, an immutable version, one-click rollback, an eval before publishing. That is not a pleasant side effect of embedding — it is its reason for being.

The cost v1 predicted ("changing a setting requires republishing") **disappears**: Slice 4's query test screen runs against a **candidate artifact built in memory**, without publishing. Iteration is free; publication records only the final result.

A single exception is set in stone: **a plaintext secret never goes into the artifact.** A credential hash goes in (an Argon2 hash of a random 32-byte secret is not a recoverable secret); the secret itself, never.

### The artifact is the knowledge deployment unit

| Inside the artifact | Why |
|---|---|
| Full body of all published docs | `read_doc` without touching git or Postgres |
| **Tombstones** (`id` + reason) | `serving` does not talk to git or Postgres, so it is the only way for `read_doc` to explain a removed doc instead of returning 404 |
| **Last valid version of a quarantined doc**, with `stale` | decision 17; without it, quarantine would become disruptive again |
| FTS5 index, **one table per language** | stopwords and stemmer differ by language; filtering by `lang` becomes a choice of table, not a `WHERE` |
| Search tuning **per language** (per-field weights, stopwords, stemmer, synonyms, boosts) | it is retrieval prompt engineering — it deserves versioning and rollback |
| MCP contract: name, description and parameters of each tool | it is prompt; see above |
| Per-profile filter rules (`profile → audience/type/tags`) | content authorization is derived from content |
| Argon2 hash of the per-profile credentials | enables local validation without reaching anything |
| Taxonomy glossary | generated from the corpus; changes when the corpus changes |
| `grimoire_version`, source commit, `sha256`, timestamp | provenance and reproducibility |

| Outside the artifact | Where it lives |
|---|---|
| Plaintext credential secret | shown once at creation, never stored in plaintext |
| Drafts, reviews, comments | Postgres |
| History, authorship, diff | git |
| Audit of MCP queries | `serving` stdout, collected externally |

**The consequence is the guarantee Section A wanted:** `serving` has no database credential, has no git credential and has no endpoint to call. A replica on another network only needs read access to the artifact store.

### Pointer, publication and rollback

The artifact is immutable, so exactly **one mutable bit** is left in the system: which version is live. It lives in a pointer file next to the artifact, in the same store:

```
{project}/{environment}/current.json  →  { grimoire_version, artifact, sha256, published_at, commit, pinned }
```

`serving` polls (~15 s) and reloads when the pointer changes. The `pinned` field is read by the **worker**, not by `serving`: with an active pin, the worker builds a candidate artifact but does not swap the pointer (see [External commit publishes on its own](#external-commit-publishes-on-its-own)). This works identically on disk, on a shared volume and in an S3-compatible bucket — a single implementation for the three hosting modes.

Publication is a **pointer-flip**:

```mermaid
flowchart LR
  P["publish Change"] --> C["atomic commit + push"]
  C --> B["artifact build"]
  X["external commit on main"] --> B
  B --> V["verify sha256"]
  V --> K{"pointer pinned?"}
  K -->|"no"| F["swap current.json"]
  K -->|"yes"| Q["stays as candidate"]
  F --> S["serving reloads on poll"]
```

Two inputs, a single exit path: authoring in the platform and an external commit converge on the same build and the same flip.

This replicates the Section C invariant on another plane: just as the atomic push makes branch divergence impossible, the pointer-flip makes a **half-published artifact unobservable**. No replica sees an intermediate state, even with a partial upload to a bucket.

Hence three properties come for free:

- **Rollback** is rewriting the pointer to a retained earlier version, writing the pin. Instant, no deploy, no rebuild.
- **Environment** is just which pointer file you write. `staging` and `prod` require no new mechanism.
- **Promotion staging→prod** is copying the pointer's version. What was tested is **byte-for-byte** what starts serving — not a rebuild that is hoped to be equivalent.

**Checksum, not signature.** The system is single-tenant and you control both ends; the real threat is not an adversary, it is partial upload and corruption. `sha256` verified on load covers the real risk. A signature would solve a problem that does not exist here.

Retention: the last N versions per project stay in the store (suggested default: 10), which defines the reach of rollback.

**The version the pointer points to is immune to retention.** Without that rule, the pin would self-destruct: with the pointer pinned the worker keeps building candidates, and at the 11th the live version would leave the window — `serving` would lose the artifact it is serving, precisely in the state in which someone explicitly asked not to touch anything. The window of N counts only versions not pointed to.

### Two-layer discovery

The previous research's manifest was one line per document in the system prompt. In the real envelope that goes from **~10k to over 40k tokens** — and even the floor already enters the context rot zone that the same research documents, where focused prompts of ~300 tokens beat full prompts of ~113k.

But the underlying problem was not size: **discovery is already solved by `search_docs`.** What the agent lacks, and no tool delivers, is the **corpus vocabulary** — and that is exactly where risk no. 1 of the whole thesis lies. The research names the failure mode: *grep returns empty for "fatores de aumento de vendas" when the doc says "drivers de receita"*.

Listing a thousand titles does not fix that. Handing over the **real tags, real entities and real types** does: the model translates the question into the doc's vocabulary *before* searching.

**Layer 1 — taxonomy glossary** (~500 tokens, exposed as an MCP *resource*, read at the start of the session and injected into the product's cached static block):

- available `type`s, with counts
- real `tags` vocabulary, with counts
- list of `entities`
- available `audience` and `lang` values
- one line describing the domain

It lists no document at all.

**Layer 2 — `list_docs(type?, tags?, entities?, lang?)`**: the listing, when actually needed, on demand and filtered.

The manifest that was going to cost from tens to over 40 thousand tokens now costs ~500 at any point of the envelope, and becomes, in practice, the **cheapest mitigation for vocabulary mismatch**.

### Tool contract

Three tools and one resource. Names and descriptions are configurable per project and travel in the artifact.

**Why MCP from day 1**, against the rule of the source research ("start with direct tool calling; MCP when ≥3 clients"): that rule assumes retrieval runs in the same process as the agent. Here it does not — `serving` is a separate process, possibly on another network, and the network boundary already exists by architectural decision. MCP is not being adopted for reuse; it is being adopted because the boundary is real either way, and a standard protocol is cheaper than a custom HTTP contract.

| Tool | Parameters | Returns |
|---|---|---|
| `search_docs` | `query`, `type?`, `tags?`, `entities?`, `lang?`, `limit?` | ranked items with `id`, `lang`, `title`, `type`, `score`, highlighted `snippet`, `version`, `last_updated`, `stale` |
| `read_doc` | `id`, `lang?`, `section?` | useful frontmatter + body, with `stale`; if the doc exceeds the cap, a section outline and a requirement for `section` |
| `list_docs` | `type?`, `tags?`, `entities?`, `lang?` | document rows (`id`, `title`, `summary`, `stale`) |
| *resource* | — | taxonomy glossary |

**`search_docs` without `lang` searches in the canonical language.** Searching all tables and combining the results would be wrong, not just expensive: **BM25 scores are not comparable across different indexes** — each table has its own corpus statistics. Ranking pt-BR against `en` in the same result would produce a meaningless order. Whoever wants another language asks explicitly.

**Citation.** Every response carries the `grimoire_version` once, and each item carries `{id, lang, title, version}`. That gives the product what it needs to render "source: doc X" and, together with the audit, makes it possible to reconstruct later exactly which corpus and which tuning produced an answer.

**Token cap.** `serving` enforces a cap per response and per snippet, configured in the artifact. When truncating, the response **says it truncated** and how many results were left. It is protection against context rot in the only place that knows the real size before sending — a high `limit` or a giant doc never degrades the agent silently.

**Language fallback.** When a language that does not exist for that doc is requested, `serving` returns the canonical one, marking `lang_requested ≠ lang_returned`, so the agent can say "I only have this in Portuguese". Incomplete translation coverage never turns into silence.

**`stale` travels in all three tools**, including `list_docs` — the promise is that the agent never receives old content without knowing it, and a listing that hides staleness would break that.

**`stale` is a different signal from the fallback**, and the two can appear together. The fallback says *"I don't have it in the language you asked for"*; `stale` says *"I have it, but it may be old"* — and covers two distinct cases with the same semantics for the agent: a translation out of sync with the canonical, and a quarantined document served at its last valid version. The field carries the reason, so the agent can qualify the answer.

**Tombstone.** `read_doc` of an `id` with `status: deleted` responds that the document was removed, instead of 404 — the agent may have cited that doc in an earlier conversation. A tombstone **does not appear** in `search_docs` or `list_docs`: it is an answer to a reference someone already had, never a discovery result.

### Identity, filter and quota

**Identity.** The artifact carries `profile → Argon2 hash of the client secret`; `serving` validates on its own. Zero dependencies: no Postgres, no `api`, no token endpoint, no JWT, no synchronized clock. It is the only design that fully honors the promise of running right next to the product on another network.

The price, explicit: credential rotation and revocation happen through publication, which couples credential operations to content publication and makes revocation take as long as a publication (seconds). With 3–5 credentials in the real envelope, this happens twice a year. In exchange, rotation gains a diff, an author and an audit — which no alternative offers.

Zero-downtime rotation: the artifact accepts **two active hashes per profile** (current and previous). The procedure is to publish the new one, migrate the client, publish removing the old one.

When this stops working: if credentials multiply, or when the end user's individual identity comes in (the JWKS evolution that Decision 3 parked), the design migrates to a short-lived token issued by `api` and validated offline with a public key — and the public key, not being a secret, travels in the artifact like everything else.

**Endpoint per project.** `/mcp/{project}`, each one serving that project's artifact with its own tool contract and its own glossary. The requirement of a per-project configurable MCP contract comes out without any conditional routing, the credential naturally scopes to one project, and leakage between projects stops being a possible class of bug.

**Per-profile filter, before ranking.** The `profile → allowed audience/type/tags` rules travel in the artifact and are applied **before** ranking — filtering afterwards would leak the count and score of restricted documents. The suite has a per-profile authorization test, which Section 5 lists as a mandatory mitigation.

**Rate limit.** Token bucket per credential, configured in the artifact. At this volume it does not exist for capacity: it exists to contain an **agent in a loop**.

**Audit.** Structured JSON on stdout, one line per query: `{ts, credential, profile, project, tool, query, result_ids, grimoire_version, lang_requested, lang_returned, stale_count, latency_ms, truncated}`. Collected externally. The three content-quality fields — `lang_requested`/`lang_returned` for translation coverage and `stale_count` for old content served — are what make the translation and quarantine queues measurable from real consumption, and not only from what the admin sees. The `grimoire_version` is what allows answering later "why did the agent answer that". At ~1,000 queries/day, this is trivially sufficient — v1's question about where to write the audit without Postgres lost its teeth along with the envelope.

### Search tuning

The hard part is Portuguese. FTS5 ships the `porter` stemmer only for English, and the most common mismatch in pt-BR is not semantic, it is morphological: the user types "emissão de fatura", the doc says "emitir fatura".

**Tuning is per language, not global.** Stemmer, stopwords and synonym dictionary are properties of a language; a monolithic tuning block would only work if there were a single language. Field weights and boosts can be shared by default and overridden per language.

| Layer | Decision | Per language? |
|---|---|---|
| Tokenization | `unicode61 remove_diacritics` — "cobrança" and "cobranca" collide, as they should | yes |
| BM25 weights per column | `title` > `tags`/`entities` > `body`, adjustable in the artifact | shared default, overridable |
| Stemming | parallel stemmed column with Snowball; the query searches both and combines scores | yes (pt and en have Snowball) |
| Stopwords | filtered when building the query, not in the index | yes |
| Synonyms | dictionary in the artifact, expanded **in the query** — expanding in the index would inflate it and prevent later tuning | yes |
| Boosts | by `type` (configurable) and by recency (weak — an old doc is often the right one) | shared default, overridable |
| Multi-language | one FTS table per language in the same `.sqlite` | — |

This is the lexical defense against vocabulary mismatch, and it is what protects the decision not to use vector RAG. If it is not enough, embeddings come in behind the **same tool** — which is precisely why retrieval has been behind a tool since day 1.

### v1's eight open questions, answered

| # | Question | Answer |
|---|---|---|
| 1 | Version discovery | `current.json` per project+environment, next to the artifact, with a ~15 s poll |
| 2 | Artifact location and integrity | the same store abstraction as the hosting modes; `sha256` in the pointer, verified on load; signature discarded |
| 3 | Artifact size | ~50 MB per project in the real envelope — distributable without sharding |
| 4 | Audit of MCP queries | JSON on stdout with `grimoire_version`, collected externally |
| 5 | Response format and citations | `grimoire_version` in the response + `{id, lang, title, version}` per item; token cap in `serving`, with signaled truncation |
| 6 | `list_docs` vs manifest | the manifest became a **taxonomy glossary** as an MCP resource; `list_docs` is layer 2, on demand |
| 7 | Rate limiting and quotas | token bucket per credential, config in the artifact, anti-loop purpose |
| 8 | Credential rotation | two active hashes per profile; publish new → migrate client → publish removing the old one |

### What Section D leaves open on purpose

- **Incremental vs. full rebuild.** With ~2,000 files, a full artifact rebuild should take seconds to a few minutes. Measure in Slice 1 before building an incremental rebuild — which is real complexity for a possibly nonexistent gain.
- **Thesis review trigger.** Multi-language doubles the count of indexed files, and the top of the envelope already touches the trigger of **2,000 indexed files**. Past that, the hybrid search discussion is back on the table — behind the same tool.

---

## 3. Decomposition into slices

Each slice gets its own spec and its own implementation cycle.

| # | Slice | Scope | Verifiable deliverable |
|---|---|---|---|
| **0** | **Docker-first foundation** | Monorepo, entrypoint with `ROLES`, `migrate`, Postgres, table queue, devcontainer, dev and prod compose, CI running the same commands, CLI for generating credential hashes, documented backup/restore procedure | `docker compose up` comes up healthy; `make test` green |
| **1** | **Read path** | Project registration, clone, canonical schema + lint + quarantine (serving the last valid version), synthesized tombstones, self-contained artifact build (FTS5 per language, tuning per language, glossary), **auto-publication of external commits with a pin on rollback**, pointer + pointer-flip, `serving` with 3 tools + resource, `stale` and language fallback, token cap, per-profile credential hash, server-side filter, **read-only** admin (plus rollback/pin) | **The product's agent already answers questions without anyone touching the platform** |
| **2** | **Authoring workspace** | Editor, draft in Postgres, Change, autosave + lint, `base_commit`, publication → commit → atomic push → build → pointer-flip, notification SSE, diff/rebase/discard | A non-dev creates and publishes a doc without touching git |
| **3** | **Review and translation** | States, section-anchored comments, approval, return, reviewer roles, queue of stale translations | A Change goes through a reviewer before publishing |
| **4** | **Advanced configuration** | Search tuning + query test screen over a **candidate artifact in memory**; per-project MCP contract + playground; staging/prod environments; promotion by pointer copy. Rollback itself already comes from Slice 1 — here it starts being used to revert **configuration**, not only content | Change a search weight and revert in one click |
| **5** | **Full IAM** | Profiles, invitations, granular permissions, local admin auth, browsable audit log | The whole team uses it with distinct permissions |
| **6** | **Observability and evals** | 👍/👎 feedback, FTS precision/recall, golden questions | You know whether retrieval got worse |

**Why slice 1 comes before authoring:** it is the only one that delivers value on its own, and it is the one that **tests the central thesis of the previous research** — agentic lexical search is enough, without vector RAG. At the start, docs are born via Claude Code in the repo itself, which is exactly the scenario slice 1 already covers. If the thesis fails, it is better to find out before building a collaborative editor on top of it.

In slices 1 to 3, admin authentication can be a single administrator configured by an environment variable. Profile credentials stay in a configuration file that holds **the Argon2 hash, ready-made** — never the plaintext secret. Slice 0 delivers the CLI command that generates the pair (secret shown once, hash to paste into the file), which keeps the invariant "a plaintext secret is never stored" valid from the first slice, not only after Slice 5. The build just copies the hash into the artifact. Slice 5 replaces the file with management in the UI, without changing any of this.

---

## 4. Consciously accepted trade-offs

| Trade-off | Gain | Accepted cost |
|---|---|---|
| Atomic push with publication | Branch divergence impossible; every fetch is a fast-forward | Nothing is published while the forge is down |
| Self-contained artifact, embedded config | `serving` without Postgres, without git, without an endpoint to reach; config with diff and rollback | **Activating** config requires publishing — iterating does not, via a candidate artifact in memory; a ~50 MB artifact |
| External commit auto-publishes | The doc is born together with the code and reaches the agent without a human step | Review stops being a universal gate; lint stands alone on this path, and rollback needs a pin |
| Quarantine serves the last valid version | A frontmatter error never takes coverage away from the agent | The artifact may serve content that does not match the current `main` |
| Credential hash in the artifact | A replica on another network depends on nothing; auditable rotation | Revocation takes as long as a publication |
| Pointer in a file, with polling | Rollback and environments with no new mechanism; byte-identical promotion | Up to ~15 s of latency for a new version to go live |
| Postgres mandatory, no SQLite alternative | One test surface instead of two | One more container in the simplest mode |
| Own review state machine | Non-technical people never see the forge; total agnosticism | Reimplementing diff, comments and approval |
| Modulith instead of microservices | Viable local mode; one deploy | Manual discipline so the boundaries do not leak |
| Canonical frontmatter schema | No interpreting JSON Schema at runtime; no dynamic forms | A project with an exotic need requires a platform change |
| Per-profile credential instead of JWT/JWKS | Zero identity federation | Coarse granularity; audit without the end user's individual identity |
| Isolated editing + notification | No CRDT, no stateful websocket, no live-document tier | Two authors on the same doc resolve the conflict at publication |
| Disposable derived index | Backup of only git + Postgres | Rebuild takes time on a large corpus |
| Multi-language with pt-BR canonical | Language coverage without duplicating document identity | The corpus doubles; the "stale translation" state is born, along with the work of maintaining it |
| No binaries in the docs | The product repo does not bloat forever | No screenshots in the docs — only Mermaid and tables |
| Tombstone in git | An old agent citation gets an explanation, not a 404 | Dead files accumulate in the repo |

---

## 5. Identified risks

| Risk | Warning sign | Planned mitigation |
|---|---|---|
| **The previous research's thesis fails** — lexical search is not enough, users use vocabulary different from the docs | Retrieval accuracy < 85% in evals; `search_docs` coming back empty | A two-front defense: the taxonomy glossary gives the model the real vocabulary before searching, and the pt-BR tuning (stemmer + synonyms) covers the morphological mismatch. If it still fails, swapping FTS5 for hybrid BM25+embeddings changes neither the contract nor the agent loop |
| **The modulith boundaries leak** — someone makes `api` call `worker` over HTTP and local mode dies | A `fetch` to localhost shows up in the code | An architecture test in CI blocking cross imports and internal network calls; an assertion that `serving` does not import a Postgres or git client |
| **Frequent merge conflicts** irritate the support team | Many rebases; complaints | Small docs (one per action/entity, <5k tokens) make collisions rare; per-key frontmatter merge eliminates the false ones |
| **Quarantine becomes a dumping ground** and nobody cleans it | The quarantine counter only grows | A visible metric on the dashboard; an alert when it grows between publications |
| **The stale translation queue becomes a dumping ground** | The stale counter only grows; high `stale_count` in the audit | Same mitigation as quarantine: a visible metric and a growth alert |
| **Incomplete translation coverage and nobody notices** | Frequent `lang_returned ≠ lang_requested` in the audit | The field exists precisely to turn "the agent answered in Portuguese to someone who asked for English" into a metric, instead of a complaint |
| **Publishing a doc triggers the product's CI** | Unnecessary pipelines in GitLab | Configurable `[skip ci]`, tested |
| **The corpus grows beyond a distributable artifact** | `.sqlite` in the hundreds of MB | ~50 MB in the real envelope, with plenty of headroom. Revisit if it goes past ~2,000 indexed files |
| **An invalid or hostile external commit lands on `main`** — the auto-published path has the lint as its only gate | Quarantine growing after external commits; strange content in the index | Blocking per-document lint, with quarantine serving the last valid version; strict scope to `docs_path`; `serving` has no credentials at all, so poisoned content does not escalate privilege |
| **The artifact build fails and the pointer gets stuck on an old version without anyone noticing** | The live `grimoire_version` does not advance despite new commits | A counter of unpublished candidate versions visible in the admin (the same panel as the pin), with an alert when it grows |
| **Leakage of restricted content** to a regular user's session | An `admin`-only doc showing up in an `end_user` response | Filter applied before ranking (not after), per-profile authorization test in the suite |
| **Compromised credential with slow revocation** | Anomalous per-credential usage in the audit | Revocation through publication (seconds); per-credential rate limit caps the damage within the window |
| **A schema upgrade takes down the corpus** | Quarantine explodes after a platform deploy | Migration generated as a reviewable Change, with `schema_version` in the doc — never mass quarantine |

---

## 6. What this survey does not close

The design is complete. What remains is measurement and operational documentation, not architectural decisions.

- **Incremental vs. full rebuild** — measure in Slice 1 before building the incremental one
- **Backup and restore procedure** — write it as part of Slice 0 (git + Postgres + how to rebuild the artifact)
- **License** — decide whether and when to open the code; until then, permissive dependencies and no embedded secrets

---

## Next steps

### 1. Thesis validation spike (before any product code)

> Take a real corpus of 100–300 Markdown docs, index it in SQLite FTS5 with BM25 and the pt-BR tuning designed in Section D (diacritics, per-field weights, Snowball stemmer, synonyms), generate the taxonomy glossary, and run 30–50 *golden* questions written by someone from support — not by whoever wrote the docs. Measure precision/recall.

It is the cheapest possible validation of the previous research's central thesis. Two variables to isolate, because they answer different questions:

- **with and without the glossary** — measures whether layer 1 really reduces vocabulary mismatch, which is the entire justification for its existence
- **with and without stemmer/synonyms** — measures how much of the tuning is actually necessary

If accuracy comes in below ~85% even with both layers, the hybrid embeddings discussion comes in **before** Slice 1, not after.

### 2. Formal specification of Slices 0 + 1

With the design closed, move on to formal specification — the scope covers multiple subsystems and does not fit a lightweight spec.

**Slices 0 and 1 together in one spec**, because slice 0 has no observable deliverable on its own and slice 1 is what validates the thesis. Slices 2 onward get their own specs after slice 1 is in production and measured.

---

## References

| Document | Relationship |
|---|---|
| [`ai-assistant-markdown-docs-without-rag.md`](./ai-assistant-markdown-docs-without-rag.md) | Source research — decides the knowledge architecture this platform implements |
| Effective context engineering for AI agents (Anthropic) | Grounds the *just-in-time* pattern and progressive disclosure via frontmatter |
| The lethal trifecta for AI agents (Simon Willison) | Threat model that justifies `serving` without a git credential and the server-side filter |
| Context Rot (Chroma) | Justifies the lean glossary + on-demand retrieval, and the token cap in `serving` |
| RAG-MCP (arXiv:2505.03275) | Grounds treating a tool description as a versioned prompt |
