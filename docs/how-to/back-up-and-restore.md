# How to back up and restore Grimoire

Run these commands from a shell that has the PostgreSQL 17 client tools, the
built application and `GRIMOIRE_POSTGRES_URL` pointing at the store. The `app`
service of `compose.yaml` has the client tools, and has the application once
`pnpm build` has run. You can back up while the instance runs: `pg_dump` takes a
consistent snapshot.

Steps marked *(read path)* cover state that arrives with the read path: cloned
repositories, the consumer profiles file and the master key. Skip them until
then. Today the store is the only state.

## Back up

1. Dump the operational store:
   `pg_dump --format=custom --file store.dump "$GRIMOIRE_POSTGRES_URL"`
2. *(read path)* Copy the directory of cloned documentation repositories, or
   confirm that each one can be cloned again from its remote.
3. *(read path)* Copy the consumer profiles file.
4. *(read path)* Keep the encryption master key in your secret vault, never next
   to the dump.

You don't need to back up publication artifacts, their search indexes or the
synthesized removal records. They are rebuilt from the repositories.

## Restore

1. *(read path)* Put the master key from the vault into `GRIMOIRE_MASTER_KEY`.
2. Restore the dump into an empty PostgreSQL:
   `pg_restore --clean --if-exists --dbname "$GRIMOIRE_POSTGRES_URL" store.dump`
3. Apply pending migrations:
   `GRIMOIRE_ROLES=migrate node dist/src/main.js`
4. *(read path)* Restore the clones directory, or let inbound sync clone the
   repositories again.
5. *(read path)* Restore the profiles file.
6. Start the serving roles and the worker.
7. *(read path)* Force a sync and check that a new version is built.

## Rehearse the restore

```bash
docker compose run --rm app sh -c "pnpm build && pnpm vitest run tests/integration/backup-restore.test.ts"
```

The test fills a store with work items, backs it up with step 1 of "Back up",
restores it into an empty store with step 2 of "Restore", checks that the items
came back and runs step 3 over the restored store.
