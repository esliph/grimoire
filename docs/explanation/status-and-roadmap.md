# About the status and the roadmap

Grimoire is built in slices. Each slice is a thin layer that can be checked on
its own. This page is about where the project stands and why the slices come in
this order. Each slice's requirements are in the canon. The reasoning behind
them is in the
[design spec](../superpowers/specs/2026-09-09-grimoire-slices-0-1-design.md).

## Where it stands

| Slice | Delivers | State |
| --- | --- | --- |
| 0 — Execution foundation | Roles chosen by configuration, the store and its migrations, the work queue, the Docker development cycle, boundary checks, credential generation, backup and restore ([`FR-0001`–`FR-0008`](../requirements/functional.md#execution-foundation)) | Built |
| 0.5 — Retrieval measurement | A dated number saying how often lexical search with a glossary finds the right document ([`FR-0009`–`FR-0011`, `FR-0043`](../requirements/functional.md#retrieval-measurement)) | Bench built. Not run: there is no real corpus yet |
| 1 — Read path | Registering a documentation repository, validating it, publishing it, and serving `search`, `read` and `list` to an agent ([`FR-0012`–`FR-0042`, `FR-0044`](../requirements/functional.md#registration-and-sync)) | Planned |
| 2 and later | Writing back to the repository, authoring, review, tuning interfaces, identity management, continuous evaluation | Outside the current spec |

## Why this order

**The foundation first.** The read path is mostly background work: sync,
validate, build, publish. Every part of it needs roles, a durable queue and a
store. Building those underneath the read path would have meant building them
twice.

**The measurement was meant to come before the read path.** The design bets on
lexical search with a vocabulary glossary, without vector retrieval. The
largest risk is that users ask in words the documents do not use. The bench
measures that risk on a real corpus, and the original plan was to stop and
rethink retrieval if the best configuration found the right document in the
top five less than 85% of the time.

That plan met a fact: the product has no documentation of its own yet, so the
real corpus, the questions and the judgments the measurement needs cannot exist.
The project chose not to wait and not to measure on someone else's corpus. The
read path starts with search tuning that has not been measured, and the
measurement no longer blocks anything
([ADR 0003](../decisions/adrs/0003-read-path-starts-with-unmeasured-tuning.md),
[`FR-0011`](../requirements/functional.md#retrieval-measurement)). The bet is
now untested while the read path is built on it. If a later measurement falls
below 85%, part of the read path will be reworked. The project carries that
risk as recorded debt
([`TD-0001`](../decisions/debt/TD-0001-search-tuning-not-measured.md)).

**The read path before authoring.** The read path is the only slice that shows
the idea works end to end: a document committed next to the code reaches the
agent without anyone opening Grimoire ([vision](../VISION.md)). Authoring and
review are worth building only once that holds.

## What you can do today

You can run every role, in one process or in several, migrate a store, generate
credentials, back up and restore the store, and run the bench on a corpus of
your own. The queue works, but no work type exists yet: only the tests and the
[queue tutorial](../tutorials/follow-a-work-item.md) put items in it.

You cannot point an agent at Grimoire yet. When the read path lands, an agent
will reach the `query` role over MCP on HTTP, with a credential per consumer
profile ([`FR-0033`](../requirements/functional.md#access-and-security)).

## What is undecided

Questions the design has not answered yet are listed, with their options, in
[`open.md`](../decisions/open.md). Several must be settled before or during
Slice 1.
