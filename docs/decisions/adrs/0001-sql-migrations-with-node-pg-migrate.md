---
status: proposed
date: 2026-12-02
scope: [migrations/, src/db/, src/roles/migrate/]
related: [FR-0004]
revisit-when: pending
---

# 0001 — Schema migrations are plain SQL files applied by node-pg-migrate

## Context and problem

FR-0004 requires versioned migrations, applied by the migrate role, with a
record of which were applied, incrementally over an existing store and with no
manual intervention. The stack already carries Kysely, which has its own
`Migrator`.

## Decision drivers

Pending: the plan that produced this ADR does not state them, and the person
has not been asked yet.

## Considered options

- (a) Versioned plain-SQL files named `<timestamp>_<name>.sql`, applied by
  node-pg-migrate's programmatic `runner` from the migrate role.
- (b) TypeScript migrations through Kysely's own `Migrator`.

## Decision

Chosen: "(a)", the reason is pending.

The `migrations/` directory is resolved from the package root, so the same path
serves the sources and the compiled output. The applied set is recorded in the
`pgmigrations` table.

## Consequences

- Good: pending.
- Neutral: the runtime depends on the `node-pg-migrate` package, not on its
  command line or on the package manager.
- Bad: pending.

## Confirmation

`tests/integration/migrations.test.ts` — result: passing (3 tests, 2026-12-02).
