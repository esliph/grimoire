# Architecture

Grimoire is one program that can play four parts. This page explains why it is
built that way, how the parts cooperate without talking to each other, and
which rules keep them apart. It describes what exists today; where the design
goes further, it says so.

## One artifact, four roles

The same build runs everywhere. What a process does is decided when it starts,
by `GRIMOIRE_ROLES`:

- **`migrate`** brings the store's schema up to date and exits.
- **`admin`** will serve the operator's panel and the operations that move the
  published version.
- **`worker`** does the slow work in the background: today it drains the work
  queue; with the read path it will sync repositories, validate documents and
  build what gets published.
- **`query`** will serve the agent's read operations.

Today `admin` and `query` only answer `/health`, and the queue has no work types
yet ([status](status-and-roadmap.md)).

The reason for one artifact is that Grimoire has to run in three very
different places — one process on a laptop, a few containers on one machine,
and an orchestrator with a managed store
([`CON-0004`](../requirements/non-functional.md)) — and a separate build per
place would be three things to test. With roles chosen by configuration, the
smallest install runs `GRIMOIRE_ROLES=all` and the largest runs one role per
container, from the same image.

The cost is that every role ships the code of every other role. A boundary that
a separate build would enforce for free has to be checked another way: see
[below](#boundaries-checked-by-ci).

## The roles never call each other

Roles cooperate through two things only: interfaces inside the artifact and the
work queue in the store ([`FR-0002`](../requirements/functional.md)). No role
opens a network connection to another.

That is what makes the topology free to change. In a single process there is no
internal port to configure. In distributed mode, stopping the worker does not
make `admin` fail a request: work simply piles up in the queue until a worker
comes back.

## The work queue

Asynchronous work is a row in the `work_items` table of the PostgreSQL store,
so it survives a crash or a restart
([`FR-0003`](../requirements/functional.md)). An item moves through four
states:

```
pending ──claim──▶ running ──handler commits──▶ completed
                      │
                      └──handler throws──▶ failed ──after 30 s──▶ pending
```

**One worker at a time.** Any number of worker processes may run, but only one
processes the queue. Before draining it, a worker takes a PostgreSQL
session-level advisory lock; the others find it taken and try again every
second. The
lock lives in the store Grimoire already requires, so no coordinator is added.
If the active worker dies, its connection closes, the lock is released, and the
next worker resets every `running` item back to `pending` before it starts.

**At least once.** A crashed item runs again, so each item can run more than
once. A handler receives a database transaction that commits together with the
item's completion; whatever it does outside that transaction — a git fetch, an
upload — repeats on reprocessing, so handlers must be idempotent
([ADR 0002](../decisions/adrs/0002-work-queue-delivers-at-least-once.md)).

**Retries.** A handler that throws, or an item with no handler for its type,
marks the item `failed` with the reason and an earliest retry time 30 seconds
later. The worker returns it to `pending` when that time passes. There is no
cap on attempts: an item that keeps failing is retried every 30 seconds, and
its `attempts` counter shows how many times it ran.

## The store

PostgreSQL is mandatory in every mode, with no embedded alternative
([`FR-0004`](../requirements/functional.md)). The schema changes only through
the SQL files in `migrations/`, applied by the `migrate` role and recorded in
the `pgmigrations` table
([ADR 0001](../decisions/adrs/0001-sql-migrations-with-node-pg-migrate.md)).

## Why the query role is isolated

`query` is the role that will face the agent, and the agent's requests carry
text a language model chose. So `query` is given nothing worth stealing: no
store credential, no repository credential, no access to the master key
([`CON-0001`](../requirements/non-functional.md), principle
[`P6`](../CONSTITUTION.md)). In the design, it will read only a self-contained
published artifact.

This is enforced at two points:

- **At startup.** A process whose only role is `query` refuses to start if it
  finds `GRIMOIRE_POSTGRES_URL`, `GRIMOIRE_MASTER_KEY` or any `PG*` variable in
  its environment ([Configuration](../reference/configuration.md#startup-refusals)).
- **In the code**, by the rules below.

## Boundaries checked by CI

Because every role ships in the same artifact, nothing in the build stops
`query` from importing the store client. The boundaries are checked on every
change instead ([`FR-0008`](../requirements/functional.md),
[`CON-0006`](../requirements/non-functional.md)):

| Rule | Keeps out |
| --- | --- |
| `query-no-operational-store`, `query-no-store-driver` | Any path from `query` to the store code or to `pg`, `kysely` or `node-pg-migrate` |
| `query-no-repository` | Any path from `query` to the git code |
| `serving-roles-no-cipher` | Any path from `query` or `admin` to the master key cipher |
| `roles-do-not-import-each-other` | One role importing another |
| `roles-no-http-client`, `roles-no-core-network` | HTTP clients and `node:http`, `https`, `http2`, `net` inside `src/roles/` |
| `credential-code-no-store` | The credential code reaching the store |
| `production-does-not-import-bench`, `bench-does-not-import-production` | Coupling between `src/` and the disposable bench |
| `no-circular-dependency` | Import cycles anywhere |

dependency-cruiser checks these rules (`pnpm boundaries`), and ESLint bans the
global `fetch` inside `src/roles/`. `tests/integration/boundaries.test.ts`
plants violations of the store, driver, role-to-role, network, `fetch` and
credential rules and checks that the run fails, so a rule that stops matching
is caught too.

Some rules name directories that do not exist yet, such as `src/git` and
`src/projects/cipher`. They are written ahead so the boundary is in place
before the code arrives.

## Credentials

A consumer will authenticate with a secret. Grimoire never stores the secret:
`pnpm generate-credential` prints a random 32-byte secret once, together with
its Argon2 hash, the verifier, and only the verifier is kept
([`CON-0002`](../requirements/non-functional.md), principle
[`P2`](../CONSTITUTION.md)). A lost secret cannot be recovered, only replaced.
The code that will check secrets against verifiers exists; the profiles file
and the endpoint that will use it arrive with the read path.

## Where to go next

- The full design, including the read path, and the reasons behind it:
  [design spec](../superpowers/specs/2026-09-09-grimoire-slices-0-1-design.md).
- Each rule above as a requirement: [`functional.md`](../requirements/functional.md),
  [`non-functional.md`](../requirements/non-functional.md).
