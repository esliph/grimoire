# Functional requirements

One requirement per section, grouped by feature. An ID is never reused, and it is the ID
that makes the blast radius computable by `grep`.

**Source.** Migrated from
`docs/superpowers/specs/2026-09-09-grimoire-slices-0-1-design.md`, which remains
the record of the **rationale** of each requirement — the why, the
discarded alternatives and the usage scenarios. The **norm** lives here: what the
system must be. Diverged? This file wins, and the spec is history.

**Numbers preserved.** `RF-001` in the spec is `FR-0001` here: same identity,
different spelling. Two exceptions, because a suffixed ID does not fit the numbering:
`RF-011a` became `FR-0043` and `RF-016a` became `FR-0044`, each with the
`Source` field. `FR-0039` is revoked and stays in place, with the reason.

## Execution foundation

### FR-0001 — Execution roles defined by configuration

- Status: active
- Subject to: CON-0001, CON-0004
- Out of scope: a code or build variant per role

The system is distributed as a single software artifact able to take on
four roles: admin serving, background processing,
read query serving and applying migrations. Which roles a
process takes on is determined by configuration at startup, never by a
code or build variant. A process may take on all of them (single instance)
or a subset (distributed mode); the migrate role runs and exits.

Only background processing accesses documentation repositories.
Query serving accesses neither the operational store nor a repository, and holds
no credential for either.

### FR-0002 — Communication between roles with no dependency on an internal network

- Status: active

Roles communicate exclusively through interfaces internal to the artifact and through the
work queue, never through network calls to one another. Single instance
mode must work with no port beyond those exposed to the outside world, and
shutting down the background process in distributed mode must produce a backlog
of pending work, never a connection error in another role.

### FR-0003 — Durable work queue with serialized execution

- Status: active

Asynchronous work is recorded durably in the operational store and
survives a process restart. At most one instance processes work at a
time, guaranteed by mutual exclusion in the store itself, with no additional component.
Work interrupted by a crash is reprocessed, and reprocessing the same item
produces the same result as a single execution.

The queue exposes, per item: type, associated project, state, number of attempts and
reason for the last failure.

### FR-0004 — Single operational store with versioned migrations

- Status: active
- Out of scope: an embedded or reduced alternative for the simplest mode

There is exactly one mandatory operational store, in every hosting
mode. The schema evolves through versioned migrations, applied by the migrate
role, with a record of what has already been applied. Migrations are incremental over
an existing store and require no manual intervention.

### FR-0005 — Equivalent development environment and continuous integration

- Status: active

The whole development cycle — run, test, validate — runs in an isolated and
reproducible environment, without requiring the installation of a runtime, store or build
tool on the machine. The only dependency admitted on the machine is the isolation
mechanism. The development commands and the continuous integration commands are the
**same commands**, not equivalents maintained in parallel.

Tests that depend on the store run against a real, ephemeral instance,
never against a simulation or an embedded substitute.

### FR-0006 — Profile credential generation from the command line

- Status: active
- Subject to: CON-0002
- Out of scope: secret recovery — only replacement exists

There is a command that generates a credential pair: a high-entropy random secret
and its derived verifier. The secret is shown only once, at
generation, and is never persisted in plaintext. The derived verifier is what is
stored and what is distributed.

### FR-0007 — Backup and restore documented and exercised

- Status: active

There is a written procedure covering what needs backup (documentation
repositories and operational store), what is disposable and rebuildable
(artifacts and indexes), and how to restore each one. The procedure is exercised at
least once on a populated instance, and the result is verified, not presumed.

### FR-0008 — Verification of architectural boundaries in continuous integration

- Status: active
- Subject to: CON-0006

Continuous integration fails if query serving comes to depend on the
operational store or on a repository, or if any role comes to call another
over an internal network. The verification is automated and runs on every change.

## Retrieval measurement

### FR-0009 — Retrieval measurement on a real corpus

- Status: active

A real corpus of 100 to 300 documents is indexed and submitted to 30 to 50
reference questions, written by someone who serves users — not by whoever
wrote the documentation, because vocabulary divergence is the variable under
test and disappears if author and questioner coincide. For each question there is
a known set of correct documents, established before any
measurement.

The metrics are defined without ambiguity: **recall@k** (the fraction of the
correct documents of a question among the first `k` results) and
**precision@k** (the fraction of the first `k` that are correct), both measured at
`k = 5` and `k = 10`, aggregated by the mean across questions — never over the total of
question-document pairs, which would let a question with many documents dominate the
result.

The report shows the aggregated values, the per-question values and the named list
of the questions that failed.

### FR-0010 — Isolation of the two mitigation variables

- Status: active

The measurement runs in four configurations, the result of crossing two
independent variables: taxonomy glossary present or absent, and
morphological and synonym handling present or absent. The report presents
the four side by side, not only the best one.

### FR-0011 — Recorded decision gate

- Status: active
- Out of scope: a precision threshold — it is measured and reported, with no gate

The result of the measurement is recorded as an explicit decision, with date and numbers.
**The reference value is recall@5 ≥ 85%, on the mean across questions, in the best of the
four configurations.** The measurement is not a prerequisite of the read path: it blocks
nothing, and the read path starts with initial tuning values declared as not measured
(ADR 0003). Below the reference value, an open decision is registered, with the numbers.
At 85% or above, the record states which configuration won, and the winning tuning
replaces the initial values of the default production tuning.

Precision enters the record so that a future degradation can be detected by
comparison, not as a pass condition: an irrelevant result among the
first five costs a few tokens, whereas a missing correct document costs
the whole answer.

The record is an artifact, not a conversation.

### FR-0043 — Execution vehicle of the spike

- Status: active
- Source: RF-011a in the design spec
- Out of scope: project registration, publishable artifact, read operations

The measurement spike runs on a **disposable bench**, not on the
production code of the read path. It does not go through project
registration, does not build a
publishable artifact, does not expose read operations and is not kept after the
measurement.

What crosses the boundary between the spike and the read path **is not the
code, it is the parameters**: the winning tuning configuration and the shape of the
glossary are carried over as configuration. This removes the circular
dependency that would exist if the spike needed the read path to run, and
keeps the spike cheap — which is the whole reason it exists first.

Accepted and explicit consequence: part of the indexing and glossary
generation work is done twice. The cost is small compared with finding out late that the
thesis does not hold.

## Registration and sync

### FR-0012 — Project registration and inbound sync

- Status: active
- Subject to: CON-0005

A project is registered by giving the repository location, the credential
when there is one, the path inside the repository where the documentation lives and the
canonical language. At registration, the **complete history** is fetched — not only the
current state, because diffs between versions and context reconstruction depend
on it.

Registration validates its inputs before any processing: an
unreachable repository, a rejected credential or a nonexistent path make registration
fail at input, with a message that points to the specific cause, instead of creating
a project that never syncs.

Sync works by periodic polling at a configurable interval, which is
the default mode and works without the platform being reachable from outside.
A push notification from the forge is optional and only reduces latency. An immediate
sync action is always available in the admin panel.

### FR-0013 — Strict scope, and read-only against the repository

- Status: active
- Out of scope: the write path — commit and push to the remote —, which is not yet required

The platform never accesses a file outside the project's configured documentation path,
even when the repository contains code, configuration and other
content.

**The platform does not write to the repository under any circumstance.** It clones,
fetches updates and reads; it does not commit changes, does not push anything to the remote and does not
create or alter files.

A consequence verified by test, not by implementation convention: after a
complete cycle of sync, validation, artifact build and publication,
the repository's file tree is **byte for byte identical** to the one that was
fetched from the remote.

## Schema and validation

### FR-0014 — Canonical document schema

- Status: active
- Out of scope: per-project schema customization; a permission field in the document

Documents are structured text with a metadata block in the header,
following a single canonical schema, versioned together with the platform and identical
for all projects.

The schema defines: an immutable logical identity, language, the schema version followed,
status (active or removed), the document type within a closed set,
title, one-line summary, audience, curated vocabulary tags,
cited domain entities, references to related documents, references
to action-type documents, content version, date of last change,
**removal reason** — mandatory when and only when the status is
"removed" — and, only in documents that are translations, the point in the canonical's
history at which the translation was synced.

There is no permission field in the document: access restriction is derived from
audience, type and tags, and a parallel field would create two sources of
truth for the same decision. References point to documents in this base,
never to product operations.

### FR-0015 — Stable logical identity, independent of location and language

- Status: active

The stable key of a document is the pair logical identity plus language. The
file's location is only a location: moving or renaming a document does not
break direct reads or cross-references. The logical identity is identical
across translations of the same document, so that a cross-reference does not
need to know in which language it will be read.

The system maintains the mapping between logical identity and location and updates it
on every sync. A manual change of the identity is treated as removal of the
old one followed by creation of the new one — it is the only path by which an identity
can change.

### FR-0016 — Schema validation as the entry gate

- Status: active

Every document is validated against the canonical schema when it enters the system. The
validation checks, beyond structural conformance: uniqueness of the pair identity
plus language, immutability of the identity relative to the previous version of the same
file, recognition of the declared schema version, and resolvability of each
cross-reference against the set of known identities of the project.

A reference that points to a removed document **resolves successfully** — the
identity remains reserved, and pointing to something that was removed is
useful information, not an error.

This is the first of the two moments at which referential integrity is
verified. The second is FR-0044, and the two have deliberately
opposite consequences.

### FR-0017 — Non-disruptive quarantine

- Status: active

A document that fails validation enters quarantine: it is visible in the admin
panel with the specific reason for the failure and **does not block the processing
of the other documents**. The granularity of failure is the document, never the
whole publication; when the divergence affects only one translation, the quarantine
is of the pair identity plus language, never of the whole identity.

When the document had been published before in a valid version, that last
valid version keeps being served, marked as possibly stale —
old valid information is preferable to silence. When the document was never
valid, it is simply not served.

### FR-0018 — Removal record, including synthesized

- Status: active

Removing a document does not make its identity disappear. The identity remains
reserved, and a direct read of it responds that the document was removed and
why — not a nonexistent-resource error. This exists because the agent may have
cited that document in an earlier conversation, and the citation deserves an explanation.

A removal record reaches the system by two paths, with different
destinations: **declared in the repository**, when someone wrote in the
document itself the status "removed" with the reason, and the document is validated
normally; or **synthesized by the platform**, when the file was deleted or
the identity was replaced — the system detects the identity that disappeared and
synthesizes the record inside the artifact, without writing to the repository. The reason
of a synthesized record names what happened: file removed, or
identity replaced, with the point in history at which it occurred.

**The set of identities removed by synthesis is derived from the
repository history**, not from state accumulated in the operational store: a complete
rebuild reproduces exactly the same synthesized records, and losing the store
loses no removal record.

### FR-0044 — Referential integrity verification at artifact build

- Status: active
- Source: RF-016a in the design spec

Referential integrity is verified twice, at different moments,
because the set it sees is different at each one. FR-0016 validates against
the set of identities known at input; the effectively **published** set
only closes at artifact build, and that is where a reference
may have become orphaned through a path nobody controlled — the target went into
quarantine, or disappeared through an external change between validation and build.

At build, **an orphan reference warns and does not block**: it is recorded in the
publication report, with source and target, the artifact is built and the
publication proceeds. Blocking here would let a single
problematic document stall the publication of all the others — exactly what
quarantine exists to prevent.

The publication report is accessible through the admin panel, and the count
of orphan references is a tracked indicator.

The asymmetry is the whole point of this requirement: **at input, an orphan reference
sends the document to quarantine; at build, it only warns.**

## Artifact and publication

### FR-0019 — Self-contained and immutable publication artifact

- Status: active
- Subject to: NFR-0004, NFR-0007
- Out of scope: history and authorship, which live in the repository; the query audit log

Each publication produces an immutable artifact that carries everything query
serving needs to operate without reaching anything: the complete body of all
published documents; removal records, with identity and reason; the last
valid version of the quarantined documents that had already been published,
marked as possibly stale; the search index, with one partition per
language; search tuning per language; the read operations contract — name,
description and parameters of each one; the per-profile content restriction rules;
the derived verifier of each profile's credentials; the response size cap
and snippet size cap; the rate limit per credential; the taxonomy glossary; and
provenance — version identifier, source revision in history, integrity
digest and generation time.

The enumeration is **exhaustive** as to what query serving uses to
answer: what is not in it, it has nowhere to obtain. The artifact also carries
the identifier of the project it belongs to, which is addressing data and
not answer data.

A plaintext secret **never** enters the artifact. The derived verifier of a credential
enters; the secret that originates it does not.

### FR-0020 — Description of the read operations treated as versioned content

- Status: active

The name, description and parameters of each read operation are
configurable per project and travel inside the artifact. Changing them produces a
new publishable version, with a reviewable diff and rollback in one action — the same
treatment a document receives. The reason is that this description is read by the
model and directly influences which operation it chooses: it is instruction
content, not infrastructure configuration.

### FR-0021 — Taxonomy glossary generated from the corpus

- Status: active
- Out of scope: listing documents — the glossary is a taxonomy, not an index

The artifact carries a compact glossary, derived from the published corpus,
containing: the available types with counts, the real tag vocabulary
with counts, the list of domain entities, the audiences and the available
languages, and one line describing the domain.

The glossary is exposed to the consumer as a read-once resource, meant to
be read at the start of the session, so that the model translates the question into the
corpus vocabulary **before** searching. Its context cost is in the order of
hundreds of tokens at any point of the sizing envelope, and it does not
grow proportionally to the number of documents.

### FR-0022 — Search tuning per language

- Status: active

Search tuning is a property of a language, not of the system. The artifact carries,
per language: text normalization including diacritic removal, morphological
handling, a stop word list and a synonym dictionary. Per-field weights
and boosts by type and by recency have a common default and can be overridden per
language.

Synonyms are expanded at query time, not built into the index —
building them into the index would inflate the artifact and prevent later tuning without a
rebuild.

Documents in different languages live in separate index partitions.
Filtering by language is choosing the partition, not filtering results.

### FR-0023 — Publication by pointer swap

- Status: active
- Subject to: NFR-0006

There is exactly one mutable element in the publication path: which version is
live. It is recorded in a pointer, per project and per environment, stored
alongside the artifacts and containing the version identifier, artifact location,
integrity digest, publication time, source revision in history and
pin indicator.

Publishing is: building the artifact, verifying its integrity digest and
rewriting the pointer. Query serving reads the pointer
periodically and reloads when it changes. **No replica ever observes an
intermediate publication state**, even if the upload of the artifact to
storage is partial.

The same mechanism works without variation in the three hosting modes — local file
system, shared volume and object storage.

### FR-0024 — An edit outside the platform's flow publishes by itself

- Status: active

A change committed to the main line of the documentation repository triggers an
artifact build and a pointer swap **automatically**, with no human
approval in the platform. While the platform is read-only against the
repository (`FR-0013`), this is the only way content changes: someone
commits to the repository, outside the platform.

A commit made by a person or by a coding assistant, outside
the platform, is not the "write path" that FR-0013 forbids; it is the input
this requirement describes, and the platform only observes it.

The gate that survives is schema validation, and it is enough because the
granularity of failure is the document: the invalid one goes to quarantine and the others
publish.

### FR-0025 — Version rollback with pointer pin

- Status: active

Rolling back is rewriting the pointer to an earlier retained version. It is instantaneous
and requires neither a rebuild nor a new deployment cycle.

Rolling back **records a pin** on the pointer. With the pin active, the system
keeps syncing, validating and building candidate artifacts, but **does not
swap the pointer** until someone explicitly releases the pin — without that, the next
committed change would silently undo the rollback, and the operator would lose
control over which version is live exactly when they asked for it not to be touched.

The admin panel shows, when there is a pin: at which version the pointer is
pinned and how many candidate versions have been built since then.

### FR-0026 — Version retention with immunity of the pointed-to version

- Status: active

The N most recent versions per project are retained, with N configurable and a default
of 10. Retention defines the reach of rollback.

**The version the pointer points to is never discarded**, regardless of the
retention window. Without this rule the pin would self-destruct: with the pointer
pinned the system keeps building candidates, and the live version would end up leaving
the window. The window of N counts only versions not pointed to.

Rolling back to a version that has already left retention is **refused**, with a message
that says the version is no longer available and lists the versions to which
rollback is possible. A rollback never fails silently nor leaves the pointer
pointing to a missing artifact.

## Read operations

### FR-0027 — Search operation

- Status: active

Search receives a query text and optional filters by type, tags,
entities and language, plus a result limit. It returns items ranked
by relevance, each with logical identity, language, title, type, score,
snippet, content version, date of last change and a possibly-stale
indicator.

A search with no explicit language operates **only in the project's canonical language**.
Searching across all partitions and combining the results would be incorrect, not
merely costly: the relevance score depends on the corpus statistics of
each partition and is not comparable across partitions. Whoever wants another language asks
for it explicitly.

### FR-0028 — Direct read operation

- Status: active

Direct read receives a logical identity, optionally a language and
optionally a section. It returns the useful metadata and the body of the document, with
a possibly-stale indicator.

If the document exceeds the configured size cap, the response **is not
truncated arbitrarily**: it returns a summary of the available sections and requires
the call to be repeated naming a section.

A direct read of a removed identity responds by explaining the removal.

### FR-0029 — List operation

- Status: active

List receives optional filters by type, tags, entities and language, and
returns document rows with identity, title, one-line summary and
a possibly-stale indicator. It is the on-demand discovery layer,
complementary to the glossary: the glossary gives the vocabulary, the list gives the
documents when they really need to be enumerated.

Removed documents **do not appear** in search or in list. The removal
record is an answer to a reference someone already had, never a discovery
result.

### FR-0030 — Signalling of possibly stale content

- Status: active

The three read operations carry a possibly-stale indicator,
**including list** — an enumeration that hides the lag would break the
promise that the agent never receives old content without knowing.

The indicator covers two distinct cases with the same semantics for the consumer,
and carries the reason so that the agent can qualify the answer: a translation whose
sync point with the canonical has fallen behind the current state of the
canonical, and a quarantined document being served at its last valid version.

### FR-0031 — Language fallback

- Status: active

When a language is requested and does not exist for that document, the response brings
the content in the canonical language and signals that the returned language differs from the
requested one, so that the agent can warn the user. Incomplete translation
coverage never shows up as silence or as an absence of results.

That signal is **distinct** from the stale indicator, and the two may
occur together: the first says "I don't have it in the language you asked for"; the second,
"I have it, but it may be old".

### FR-0032 — Response size cap with declared truncation

- Status: active

Query serving imposes a size cap per response and per
snippet, configured in the artifact. When truncating, the response **declares that
it truncated** and how many results were left out. A high limit requested by the
consumer, or a very large document, never silently degrades the agent's context.

## Access and security

### FR-0033 — Consumer identity validated locally

- Status: active
- Out of scope: token issuance, synchronized clock, a store lookup during validation

Each consumer identifies itself with a credential associated with a profile.
Query serving validates the credential against the derived verifier that
came inside the artifact, without querying the operational store, without calling an issuance
endpoint and without depending on a synchronized clock. This is what allows operating on a network
separate from the platform, with read-only access to storage.

Each profile accepts **two simultaneously active verifiers** — the current one and the
previous one — to allow rotation without unavailability: publish adding the
new one, migrate the consumer, publish removing the old one. Accepted consequence:
rotation and revocation take the time of one publication.

### FR-0034 — Endpoint per project

- Status: active

Each project has its own endpoint, serving that project's artifact
with its own operation contract and its own glossary. A
credential is naturally scoped to one project, and content from one project appearing
in a query of another stops being a possible class of failure.

### FR-0035 — Content restriction applied before ranking

- Status: active
- Subject to: NFR-0005

The rules that map a profile to the allowed audiences, types and tags
travel in the artifact and are applied **before** ranking. Filtering
afterwards would leak the result count and the score of a restricted document, even
without delivering the content.

### FR-0036 — Rate limiting per credential

- Status: active

Each credential has a rate limit configured in the artifact. At the expected volume the
purpose is not capacity: it is to contain an agent stuck in a retry loop.

### FR-0037 — Query audit log

- Status: active
- Subject to: NFR-0008
- Out of scope: persistence of the log by the platform — it is emitted for external collection

Each query emits a structured line containing: time, credential, profile,
project, operation, query text, returned identities, queried base
version, requested language, returned language, number of items marked
as possibly stale, latency and truncation indicator.

Three of those fields exist to make measurable, from real consumption,
problems that the admin panel alone does not see: the divergence between
requested and returned language measures translation coverage; the count of stale
items measures old content actually served; and the queried base
version is what allows reconstructing, later, why the agent answered what it
answered.

### FR-0038 — Repository access credentials protected and of restricted use

- Status: active
- Out of scope: returning the credential through the admin interface, even masked

Repository access credentials are stored encrypted, with a master key
supplied by environment configuration. **Only the background processing
role decrypts them.** Once saved, they can only be replaced.

The serving roles — admin and query — have no access to the
master key: the component exposed to content that the model influences does not have
even the possibility of reaching the repository.

## Panel and verification

### FR-0039 — Marker that prevents the platform's commit from triggering the product's build pipeline

- Status: revoked

Revoked before taking effect. Since `FR-0013` fixes the platform as read-only
against the repository, the requirement has no way to manifest in this
slice: it was moved to Out of Scope, bound for Slice 2. The identifier
stays reserved so that references external to the spec do not come to point to
something else.

### FR-0040 — Read-only admin panel

- Status: active
- Subject to: NFR-0002, NFR-0009
- Out of scope: authoring, review and translation; any write to the repository

The admin panel exposes, without allowing content editing: registered
projects, with state and time of last sync; the quarantine queue,
per document, with the specific reason and since when; the built base
versions, with provenance, and which one is live; the pointer pin state
and the number of unpublished candidate versions; the report of the last
publication, including orphan references; the breakdown of the end-to-end
latency of the last content inflow — detection by sync, artifact
build and adoption of the new version; the work queue, with pending and
failed items; and growth indicators — quarantine count between publications,
accumulated candidate versions and orphan references.

The **only** write operations available are rolling back a version, pinning and
releasing the pointer pin, and triggering an immediate sync. None of them
alters document content, and none writes to the repository.

Admin access belongs to a single administrator, configured by an environment
variable. **Consumer profiles live in a configuration file**, which is the
source of truth for profiles and contains, per profile: the derived verifier, the allowed content and the rate limit. The
plaintext secret never appears in it, and the artifact build copies that
content into the artifact without transforming it.

### FR-0041 — Reference client for end-to-end verification

- Status: active
- Out of scope: being the product's agent; decision loop, prompt, production surface

The delivery includes a minimal client that connects to a project's endpoint,
authenticates with a profile credential, reads the glossary resource and exercises the
three read operations. It exists because the success criterion — "the agent
answers without anyone touching the platform" — is not verifiable without a
consumer, and it also serves as the instrument of the per-profile restriction tests and
of the latency measurements.

It is a deliverable of the read path and does not take part in the measurement spike
(`FR-0043`).

### FR-0042 — Measurement of rebuild cost and query latency

- Status: active
- Subject to: NFR-0001
- Out of scope: incremental rebuild

Two measurements are run and recorded, both on the real corpus and on a
synthetic corpus at the top of the sizing envelope (2,000 indexed
files): the **cost of a complete artifact rebuild**, with which the
decision on building incremental rebuild is taken, and not before; and the
**latency of the read operations**, in percentiles, measured at query
serving.

The second is what makes the targets of NFR-0001 and NFR-0002 measurable instead of
aspirational: a performance target with no instrument is simply never
checked.
