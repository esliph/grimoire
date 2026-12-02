# Constitution

Version: 5

What is inviolable in Grimoire, and what verifies each claim. A principle with no
named verification mechanism is a slogan: it may enter, marked as such, until
someone says how to verify it.

Each principle is anchored in a living requirement, not in a success criterion of the
source spec: `docs/superpowers/` is not a living artifact, and a `CS` cited here
does not resolve to any item of the canon.

## Principles

### P1. The repository is the only source of the base

Nothing reaches the consumer that is not versioned and reviewable in the documentation
repository; no answer is untraceable to the revision that produced it.
Verified by: `NFR-0008`, whose audit line reconstructs which corpus and
which tuning answered, and `FR-0024`, which makes a commit to the repository
publish without human action.

### P2. A plaintext secret is never persisted

What is stored is the derived verifier; the secret is shown once and disappears.
This holds for the operational store, the configuration file, the published artifact, the log
line — and the code itself.
Verified by: `CON-0002` and `CON-0007`.

### P3. No replica observes an intermediate publication state

A half-done publication is unobservable, even under a partial upload to
storage, and every artifact has its integrity digest checked on
load.
Verified by: `NFR-0006`.

### P4. Document content is data, never instruction

Indexed text influences search results and nothing else: it does not alter the operation
contract, the profile restriction or the system's behaviour. The component
exposed to that content has no privilege to escalate.
Verified by: `CON-0003` and `CON-0001`.

### P5. Text exposed to the agent is a prompt, and receives the discipline of a document

The name, description and parameters of the read operations are not interface
copy: they travel in the artifact, and changing them produces a new version with a
reviewable and reversible diff, like any document in the base.
Verified by: `FR-0020`.

### P6. The boundary between roles is verified by automation, not by discipline

The query serving role carries no store credential, no repository
credential and no access to the master key; violating a boundary fails
continuous integration.
Verified by: `CON-0006` and `CON-0001`.

## Governance

A domain rule lives in `docs/requirements/`; a one-off technical decision, in
`docs/decisions/adrs/`; a working agreement, in `CONTRIBUTING.md`.

An amendment happens only when asked for, never as a side effect of another
task. Each amendment raises the version by one and adds a row to the log. A revoked
principle stays listed, with what revoked it.

## Amendment log

| Date | Version | Change | Why |
| --- | --- | --- | --- |
| 2026-09-10 | 1 | Initial creation. | — |
| 2026-09-10 | 2 | The six real principles replace the seed's placeholder. No principle was revoked — there were none. | The architecture survey and the design spec already fixed these invariants without a place for them to live. Refuted by `decision-adversary` before being proposed; what the refutation knocked down is in "Left out". |
| 2026-09-10 | 3 | Editorial correction, with no change of principle: the v2 text was restored from an indentation corruption, and the references to the source spec's phasing left the body, replaced by the mechanism or requirement that anchors them. | The corruption had eaten the first character of the continuation lines, and the spec's phasing is not a living artifact. |
| 2026-12-01 | 4 | `kanon` format, with no change of principle: principles numbered `P1`–`P6` with `Verified by`, a governance section, the log as a table and renamed IDs (`RF` → `FR`, `RNF` → `NFR` or `CON`). The preamble no longer cites a check from the previous toolkit, and a principle with no named verification now enters marked as a slogan instead of being refused. | Replacement of the living documentation toolkit by `kanon`. |
| 2026-12-01 | 5 | Translation to English, with no change of principle. | The repository's documentation is written in English (`CONTRIBUTING.md`, "Language"). |

## Left out, and why

A record of what was considered and refused, so that the discussion does not restart from
scratch:

- **"Documentation and code travel in the same commit"** — true only while the
  platform is read-only against the repository (`FR-0013`). When the
  write path comes in and the platform starts committing on its own,
  it will produce documentation-only commits: the principle does not become stricter,
  it becomes false. What survives of it is `P1`.
- **"Every published version can be rolled back"** — false at the edge: rolling back to a version
  outside the retention window is refused by design. Rollback and retention are
  `FR-0025` and `FR-0026`, requirements and not principles.
- **"Retrieval is measured on a real corpus, never presumed"** — a desirable
  invariant with no recurring enforcement: the criteria that would verify it are
  one-time events of the measurement spike (`FR-0043`), satisfied once and never
  again. It enters when there is an `NFR` that mandates the measurement at every change of the
  retrieval layer.
- **"The local repository is authoritative; the forge is optional"** — it is the
  most structural invariant of the source survey, and `CON-0005` declares it. It was left out
  because it has no verification instrument at all. That is a gap to decide, not a
  principle to proclaim.
- **"Code in English, content in pt-BR"** — a working agreement, not a product
  invariant. Address: `CONTRIBUTING.md`.
