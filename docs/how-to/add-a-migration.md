# How to add a schema migration

This guide changes the schema of the operational store. Migrations are plain SQL
files in `migrations/`, applied in name order by the `migrate` role.

## 1. Create the file

Name it `<milliseconds since the epoch>_<kebab-case-name>.sql`. The prefix sets
the order, so it must be greater than the prefix of the last migration. To get
the current time in milliseconds:

```bash
docker compose run --rm app node -e "console.log(Date.now())"
```

For example: `migrations/1767225600000_add-projects.sql`.

## 2. Write the up and down parts

```sql
-- Up Migration

CREATE TABLE projects (
  identifier text PRIMARY KEY
);

-- Down Migration

DROP TABLE projects;
```

Both marker comments are required, spelled exactly as above: node-pg-migrate
splits the file on them.

Never edit a migration that has been merged. A store that already applied it
will not apply it again. Add a new file instead.

## 3. Update the types

Add or change the table in the `Database` interface in
[`src/db/postgres/types.ts`](../../src/db/postgres/types.ts), so that Kysely
queries see the new shape.

## 4. Apply and test

```bash
docker compose run --rm app pnpm build
docker compose run --rm -e GRIMOIRE_ROLES=migrate app node dist/src/main.js
docker compose run --rm app pnpm vitest run tests/integration/migrations.test.ts
```

The `migrate` role prints `migrations applied`. If you changed `work_items`,
update the column list in `tests/integration/migrations.test.ts`. A new table
gets its own test against a migrated store: `createEphemeralDb` in
`tests/integration/support/` gives each suite a fresh, migrated database.

## 5. Update the documentation

- Describe the change in [The operational store](../reference/operational-store.md).
- If the change chose between alternatives, record it as an ADR in
  [`docs/decisions/adrs/`](../decisions/adrs/), following
  [`TEMPLATE.md`](../decisions/adrs/TEMPLATE.md).
