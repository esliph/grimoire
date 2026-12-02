# How to add a schema migration

This guide adds a change to the operational store's schema. Migrations are
plain SQL files applied by the `migrate` role
([ADR 0001](../decisions/adrs/0001-sql-migrations-with-node-pg-migrate.md)).

## 1. Create the file

Name it `<milliseconds since the epoch>_<kebab-case-name>.sql` in `migrations/`.
The prefix orders the migrations, so it has to be greater than the last one:

```bash
docker compose run --rm app node -e "console.log(Date.now())"
```

For example, `migrations/1767225600000_add-projects.sql`.

## 2. Write the up and down parts

```sql
-- Up Migration

CREATE TABLE projects (
  identifier text PRIMARY KEY
);

-- Down Migration

DROP TABLE projects;
```

The two marker comments are required and spelled exactly like this: they are
how node-pg-migrate splits the file.

Never edit a migration that has been merged: a store that already applied it
will not apply it again. Change the schema with a new file instead.

## 3. Update the types

Add or change the table in `Database` in
[`src/db/postgres/types.ts`](../../src/db/postgres/types.ts), so Kysely queries
see the new shape.

## 4. Apply and test

```bash
docker compose run --rm app pnpm build
docker compose run --rm -e GRIMOIRE_ROLES=migrate app node dist/src/main.js
docker compose run --rm app pnpm vitest run tests/integration/migrations.test.ts
```

The migrate role prints `migrations applied`. If the change touches
`work_items`, the column list in `tests/integration/migrations.test.ts` changes
with it. A new table gets its own test against the migrated store; the
`createEphemeralDb` helper in `tests/integration/support/` gives each suite a
fresh, migrated database.

## 5. Record the decision, when there is one

A schema change is costly to reverse. If it chose between alternatives, record
it as an ADR in [`docs/decisions/adrs/`](../decisions/adrs/), following
[`TEMPLATE.md`](../decisions/adrs/TEMPLATE.md).
