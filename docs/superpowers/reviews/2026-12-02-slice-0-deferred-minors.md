# Slice 0 — deferred minors from the final review

Source: final whole-branch review of `feat/slice-0-execution-foundation` (base `ddba90f`, reviewed at `702681b`, fixes in `d01d9e1`). The three Important findings are already fixed. These twelve Minor findings were deferred on purpose; none blocks Slice 1.

Verification command for every item: `docker compose run --rm app pnpm verify`. Fix each with a test that fails first. Line numbers are those at `d01d9e1`; re-check them before editing.

## Code

1. **A second SIGINT/SIGTERM re-runs shutdown** — `src/main.ts:13-17`. The second signal calls `proc.stop()` again, `db.destroy()` hits pg's "Called end on pool more than once" as an unhandled rejection, and the process exits 1. A `stop()` failure is also unhandled. Fix: keep the first stop promise, reuse it on later signals, and add a `.catch` that logs and exits non-zero.
2. **The unlock error can hide the original error** — `src/queue/exclusion.ts:27-29`. With a dead connection the `finally` unlock throws, and `onStoreError` logs that error instead of the real one. Fix: swallow (or log separately) an unlock failure so the body's error propagates.
3. **Two clocks are mixed** — `src/queue/repository.ts` (`fail` and `promoteDueFailed` use `new Date()`; `claim` and the column defaults use the database's `now()`). With clock skew an item can be promoted yet not claimable. Fix: use `now()` throughout, for example `available_at = now() + interval`.
4. **Caller obligation kept as a comment** — `src/queue/repository.ts:60-61` ("call only while holding `withExclusivity`"). The comments rule prefers a type. Fix: a branded `ExclusiveConnection` handed to the `withExclusivity` body and required by `resetRunning`. This changes the Task 3 interface, so update the tests.
5. **Comment form** — `src/queue/exclusion.ts:6-12` is five lines and its first sentence repeats the return type. Keep only the session-scope and pinning reason, placed at the `db.connection()` call.
6. **Repeated column list and cast** — `src/queue/repository.ts`: `COLUMNS` is declared after `toItem`, it repeats `RawRow`, and the `RETURNING` list in `claim` repeats it again; there is a `row as RawRow` cast. Fix: derive the list from one place and drop the cast.
7. **Comment whose reason does not hold** — `vitest.config.ts:6` says forks avoid database name collisions, but names are UUIDs (`tests/integration/support/ephemeral-db.ts`). Give the real reason (process isolation of the ports and the pool) or drop the comment.

## Tests

8. **Name overclaims** — `tests/integration/backup-restore.test.ts` ("applies pending migrations over the restored store") runs with zero pending migrations, so it passes even if incremental migration is broken. Nothing exercises incremental migration yet because there is one migration. Rename it, or add a second test migration fixture.
9. **FR-0002 topology test passes trivially** — `tests/integration/topologies.test.ts:33-52`. No worker runs, so there is nothing to shut down. Also `proc.stop()` is not in a `finally`, so a failed assertion leaks the fixed ports 13000-13020. Fix: run a worker in that scenario and wrap each `stop()` in `try/finally`.
10. **Fixed sleep stands in for the lock** — `tests/integration/queue/loop.test.ts` (`only one of two instances processes`, a 200 ms `setTimeout`). If the first loop is slow the test fails falsely. Fix: wait on `pg_locks` for the advisory lock (`locktype = 'advisory' AND objid = WORKER_LOCK_KEY AND granted`), as the recovery test already does.
11. **Planted files can survive an aborted run** — `tests/integration/boundaries.test.ts`. A run killed before `afterEach` leaves `__violation-*.ts` in `src/`; `.gitignore` hides them from `git status` and they later break `pnpm boundaries` confusingly. Fix: delete leftovers in a `beforeAll`, or fail loudly if any exist.

## Config and canon

12. **Other `PG*` variables are not refused in the query role** — `src/config/env.ts:33-44`. `PGPASSWORD` and similar still count as a store credential under CON-0001. CON-0008 already says `Verified by: review`; either refuse them in `loadConfig` or add the automated check named in CON-0008.
13. **ADR confirmation results left pending** — `docs/decisions/adrs/0001-sql-migrations-with-node-pg-migrate.md` and `0002-work-queue-delivers-at-least-once.md`. The tests named in "Confirmation" exist and pass; the result line can be filled in. Drivers, `revisit-when` and consequences stay `pending` until the person answers.
