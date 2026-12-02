# Non-functional requirements and constraints

Measurable properties of the system (`NFR`) and, apart, limits imposed on the
solution (`CON`). An ID is never reused; each prefix has its own sequence.

**Source.** Migrated from the "Non-functional requirements" table of
`docs/superpowers/specs/2026-09-09-grimoire-slices-0-1-design.md`. The spec
remains the record of the rationale; the norm lives here. The spec and the
first migration used a single prefix, `RNF`; the correspondence is this:

| Spec | Here | | Spec | Here |
| --- | --- | --- | --- | --- |
| `RNF-001` | `NFR-0001` | | `RNF-005` | `CON-0001` |
| `RNF-002` | `NFR-0002` | | `RNF-006` | `CON-0002` |
| `RNF-003` | `NFR-0003` | | `RNF-008` | `CON-0003` |
| `RNF-004` | `NFR-0004` | | `RNF-011` | `CON-0004` |
| `RNF-007` | `NFR-0005` | | `RNF-012` | `CON-0005` |
| `RNF-009` | `NFR-0006` | | `RNF-015` | `CON-0006` |
| `RNF-010` | `NFR-0007` | | `RNF-016` | `CON-0007` |
| `RNF-013` | `NFR-0008` | | | |
| `RNF-014` | `NFR-0009` | | | |

**Sizing envelope** referred to by several of these requirements: 200 to
1,000 documents per language per project, 2 to 5 projects per instance, 100 to
1,000 queries per day, a cap of 2,000 indexed files per project.

## Quality

### NFR-0001 — Latency of the read operations

- Characteristic: performance
- Scale: 95th percentile latency, measured at query serving, with 2,000 indexed files
- Must: search in up to 300 ms; direct read in up to 150 ms
- Status: active

A search query responds in up to 300 ms at the 95th percentile, and a direct read in
up to 150 ms at the 95th percentile, measured at query serving, for a corpus
at the top of the sizing envelope (2,000 indexed files).

### NFR-0002 — Latency between commit and availability

- Characteristic: performance
- Scale: time between the commit of a change to the repository and its availability to the consumer
- Meter: admin panel, broken down into sync, build and pointer read
- Must: not exceed the sum of the sync interval, the artifact build time and the pointer read interval
- Status: active

The latency between the commit of a change to the repository and its
availability to the consumer does not exceed the sum of the configured sync
interval, the artifact build time and the pointer read
interval — a default of approximately 15 s. This composition is observable in the
admin panel, broken down into the three terms.

### NFR-0003 — Capacity envelope without partitioning

- Characteristic: capacity
- Scale: documents per language per project, projects per instance, queries per day
- Must: serve the sizing envelope without partitioning the artifact
- Status: active

The system serves the envelope of 200 to 1,000 documents per language per project, 2
to 5 projects per instance, and 100 to 1,000 queries per day, **without
partitioning the artifact**.

### NFR-0004 — Artifact distributable as a single unit

- Characteristic: capacity
- Scale: size of the publication artifact per project
- Must: distributable as a single unit, in the order of tens of megabytes within the expected envelope
- Status: active

The publication artifact remains distributable as a single unit, in the order of
tens of megabytes per project within the expected envelope. Exceeding 2,000
indexed files per project is the trigger to revisit the retrieval and
distribution strategy.

### NFR-0005 — Content restriction without indirect leakage

- Characteristic: security
- Status: active

The per-profile content restriction is applied before ranking, so that
neither content, nor count, nor score reveals the existence of a document outside
the profile's scope.

### NFR-0006 — Verified integrity and publication without intermediate state

- Characteristic: integrity
- Status: active

Every artifact has its integrity digest verified on load. An intermediate
publication state is unobservable by any replica, even under a partial
upload to storage.

### NFR-0007 — Queries survive repository unavailability

- Characteristic: availability
- Status: active

Unavailability of the remote repository interrupts the inflow of new content,
but does not affect query serving, which keeps serving the last published
version without touching a repository. Once the connection is restored, sync
resumes without intervention.

### NFR-0008 — Audit sufficient to reconstruct an answer

- Characteristic: observability
- Status: active

Every query produces a structured audit line sufficient to reconstruct,
later, which corpus and which tuning produced an answer.

### NFR-0009 — Unboundedly growing queues are visible

- Characteristic: operability
- Status: active

Queues that can grow without limit — quarantine, unpublished candidate
versions, failed work — have a visible count and growth signalling
between publications.

## Constraints

### CON-0001 — Query serving with no privilege to escalate

- Reason: it is the component exposed to content that the model influences
- Status: active

The query serving role has no operational store credential,
no repository credential, and no access to the encryption master key.

### CON-0002 — Plaintext secrets never persisted

- Status: active

Plaintext secrets are not persisted in any store, configuration file,
artifact or log record. Only derived verifiers are stored and
distributed.

### CON-0003 — Document content is data, never instruction

- Status: active

Indexed content influences search results and nothing else: it does not alter the
operation contract, the profile restriction or the system's behaviour.

### CON-0004 — Three hosting modes with no build variation

- Status: active

The system operates in three hosting modes — a single process on the machine,
an isolated environment on one machine, and orchestrated with a managed store and
object storage — with no variation of code or build, only of
configuration.

### CON-0005 — No essential dependency on a specific forge

- Status: active

No essential feature depends on the programmatic interface of a specific
forge. Only the repository protocol is used on the critical path, and the
total absence of a remote repository is a valid configuration.

### CON-0006 — Role boundaries verified by automation

- Verified by: continuous integration
- Status: active

The boundaries between roles are verified automatically in continuous
integration, not kept by discipline.

### CON-0007 — No embedded secret and with permissive licences

- Reason: keep open the future decision about open-sourcing the code
- Status: active

No secret is embedded in the code, and the dependencies have permissive licences.

### CON-0008 — The system is configured only through `GRIMOIRE_`-prefixed environment variables

- Reason: CON-0004 — hosting modes vary only by configuration
- Verified by: `tests/unit/config/env.test.ts` (refusals in the isolated `query` role); review for the rest
- Status: draft

Each variable a role reads from its environment is listed here, one row per
variable. Variables read only by tests, the bench or the reference client stay
out.

| Variable | Read by | Required | Default |
| --- | --- | --- | --- |
| `GRIMOIRE_ROLES` | every process | yes | none — `all` or a comma-separated list of `admin`, `worker`, `query`, `migrate` |
| `GRIMOIRE_POSTGRES_URL` | `admin`, `worker`, `migrate` | yes for those roles; refused at startup in a process that takes on only `query` (`CON-0001`) | none |
| `GRIMOIRE_ADMIN_PORT` | `admin` | no | `3000` |
| `GRIMOIRE_QUERY_PORT` | `query` | no | `3001` |
| `GRIMOIRE_MASTER_KEY` | — in this slice; refused at startup in a process that takes on only `query` (`CON-0001`) | no | none |

Any `PG`-prefixed variable (`PGPASSWORD`, `PGHOST` and the other libpq client variables)
is refused at startup in a process that takes on only `query`: it would be a store
credential outside the `GRIMOIRE_` set (`CON-0001`).
