# About the architecture

Grimoire is one program that can play four parts. This page is about why it is
built that way and how the parts work together without talking to each other.
Two topics have their own pages: [the work queue](work-queue.md) and
[the security boundaries](security-boundaries.md).

The page describes what exists today and says where the design goes further.

## One artifact, four roles

The same build runs everywhere. When a process starts, `GRIMOIRE_ROLES` decides
what it does:

- **`migrate`** brings the store's schema up to date and exits.
- **`admin`** will serve the operator's panel and the operations that change
  the published version.
- **`worker`** does the slow work in the background. Today it drains the work
  queue. With the read path, it will sync repositories, validate documents and
  build what gets published.
- **`query`** will serve the agent's read operations.

Today `admin` and `query` only answer `/health`, and the queue has no work types
yet ([status](status-and-roadmap.md)).

Grimoire has to run in three very different places: one process on a laptop, a
few containers on one machine, and an orchestrator with a managed store
([`CON-0004`](../requirements/non-functional.md)). A build for each place
would be three things to test and three things to get out of step. With roles
chosen by configuration, the smallest install runs `GRIMOIRE_ROLES=all` and the
largest runs one role per container, from the same image.

This has a cost: every role ships the code of every other role. A separate build
would keep the `query` role away from the store client for free. In a single
artifact that boundary has to be checked some other way, which
[About the security boundaries](security-boundaries.md#boundaries-checked-on-every-change)
covers.

## The roles never call each other

Roles cooperate through two channels only: interfaces inside the artifact, and
the work queue in the store ([`FR-0002`](../requirements/functional.md)). No
role opens a network connection to another.

This is what lets the topology change freely. A single process has no internal
port to configure. In distributed mode, stopping the worker does not make
`admin` fail a request: the work piles up in the queue until a worker comes
back. The alternative, roles calling each other over HTTP, would need service
discovery, retries and timeouts between them, and a role down would show up
as errors in the others.

## One store, always PostgreSQL

Every mode needs PostgreSQL, with no embedded alternative for the smallest one
([`FR-0004`](../requirements/functional.md)). The laptop install pays for this
with one more container, and in exchange it is the same system as a production
install. The work queue leans on PostgreSQL too: its durability, its single
active worker and its retries are built from transactions, row locks and an
advisory lock ([About the work queue](work-queue.md)).

The schema changes only through SQL files applied by the `migrate` role
([ADR 0001](../decisions/adrs/0001-sql-migrations-with-node-pg-migrate.md)).
Because applying migrations is a role of its own, a deployment can run it once,
before the other roles start. The `distributed` profile of `compose.yaml` does
exactly that.

## Where the design goes next

The read path adds the parts that make Grimoire useful: registering a
documentation repository, validating its documents, building a self-contained
artifact and publishing it by moving a pointer. The `query` role will read only
that artifact. The full design, and the reasons behind it, are in the
[design spec](../superpowers/specs/2026-09-09-grimoire-slices-0-1-design.md).
