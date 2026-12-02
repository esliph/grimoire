# Status and roadmap

Grimoire is built in slices, each one a thin layer that can be checked on its
own. This page says where the project stands and why the slices come in this
order. The requirements of each slice are in the canon; the reasoning behind
them is in the [design spec](../superpowers/specs/2026-09-09-grimoire-slices-0-1-design.md).

## Where it stands

| Slice | What it delivers | State |
| --- | --- | --- |
| 0 — Execution foundation | Roles by configuration, the store with migrations, the work queue, the Docker development cycle, boundary checks, credential generation, backup and restore ([`FR-0001`–`FR-0008`](../requirements/functional.md#execution-foundation)) | Built |
| 0.5 — Retrieval measurement | A dated number saying whether lexical search with a glossary finds the right document often enough ([`FR-0009`–`FR-0011`, `FR-0043`](../requirements/functional.md#retrieval-measurement)) | Bench built; the measurement waits for real questions and judgments |
| 1 — Read path | Registering a documentation repository, validating it, publishing it, and serving `search`, `read` and `list` to an agent ([`FR-0012`–`FR-0042`, `FR-0044`](../requirements/functional.md#registration-and-sync)) | Planned |
| 2 and later | Writing back to the repository, authoring, review, tuning interfaces, identity management, continuous evaluation | Out of the current spec |

## Why this order

**The foundation first,** because the read path is mostly background work —
sync, validate, build, publish — and every piece of it needs roles, a durable
queue and a store. Building those under the read path would mean building them
twice.

**The measurement before the read path,** because the whole design bets on
lexical search plus a vocabulary glossary, without vector retrieval. The
largest risk is that users ask in words the documents do not use. The bench
measures that on a real corpus: if the best configuration finds the right
document in the top five less than 85% of the time, the read path is not built
as designed, and retrieval is discussed again first
([`FR-0011`](../requirements/functional.md#retrieval-measurement)). Finding that
out costs days now and months later.

**The read path before authoring,** because it is the only slice that shows the
idea works end to end: a document committed next to the code reaches the agent
with nobody opening Grimoire ([vision](../VISION.md)). Authoring and review are
worth building only after that holds.

## What this means if you try it today

You can run every role, in one process or in several, migrate a store,
generate credentials, back up and restore the store, and run the bench on your
own corpus. The queue works, but no work type is registered yet: only the tests
put items in it.

When the read path lands, an agent will reach the `query` role over MCP on
HTTP, with a credential per consumer profile (the design spec's
[inherited constraints](../superpowers/specs/2026-09-09-grimoire-slices-0-1-design.md#inherited-constraints)
and [`FR-0033`](../requirements/functional.md#access-and-security)). You cannot yet point an agent at Grimoire: the `query` role
answers only `/health`.

## What is undecided

Questions the design has not answered yet are listed, with their options, in
[`open.md`](../decisions/open.md). Several of them must be settled before or
during Slice 1.
