# Back up and restore Grimoire

Run the commands with `GRIMOIRE_POSTGRES_URL` pointing at the store, from a
shell that has the PostgreSQL 17 client tools and the built application. The
`app` service image has both after `pnpm build`.

## Back up

1. Dump the operational store:
   `pg_dump --format=custom --file store.dump "$GRIMOIRE_POSTGRES_URL"`
2. Copy the directory of cloned documentation repositories, or confirm that
   each one can be cloned again from its remote. The synthesized removal
   records are derived from their history (FR-0018).
3. Copy the consumer profiles file.
4. Keep the encryption master key in the organization's secret vault, never
   next to the dump.

Publication artifacts, their search indexes and the synthesized removal
records need no backup: they are rebuilt from the restored repositories.

## Restore

1. Put the master key from the vault into `GRIMOIRE_MASTER_KEY`.
2. Restore the dump into an empty PostgreSQL:
   `pg_restore --clean --if-exists --dbname "$GRIMOIRE_POSTGRES_URL" store.dump`
3. Apply pending migrations:
   `GRIMOIRE_ROLES=migrate node dist/src/main.js`
4. Restore the clones directory, or let inbound sync clone it again.
5. Restore the profiles file.
6. Start the serving roles and the background role.
7. Force a sync and check that a new version is built.

## Rehearse the restore

`docker compose run --rm app sh -c "pnpm build && pnpm vitest run tests/integration/backup-restore.test.ts"`
fills a store with work items, backs it up with "Back up" step 1, restores it
into an empty store with "Restore" step 2, checks that the items come back,
and runs "Restore" step 3 over the restored store.
