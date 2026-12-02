# Grimoire · Slice 0 — Execution foundation: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Project:** Grimoire — organization [`esliph`](https://github.com/esliph), repository `github.com/esliph/grimoire`.

**Goal:** Deliver a single software artifact that takes on four roles by configuration, on top of a PostgreSQL store with versioned migrations and a durable work queue, with the development cycle and continuous integration running exactly the same commands.

**Architecture:** A single TypeScript package, compiled to ESM, with a `bootstrap` that reads the `GRIMOIRE_ROLES` variable and activates only the requested roles — `admin`, `worker`, `query`, `migrate`. Roles live in sibling directories under `src/roles/` and never import each other; asynchronous communication goes through the `work_items` table in PostgreSQL. Exclusivity of background processing comes from `pg_try_advisory_lock` on a dedicated connection, with no extra component. The boundaries between roles are import-graph rules checked by `dependency-cruiser` in continuous integration.

**Tech Stack:** TypeScript 5.7 on Node.js 22 · Fastify 5 · Kysely + `pg` · node-pg-migrate (SQL migrations) · Vitest 3 · `@node-rs/argon2` · dependency-cruiser · Docker Compose

**Spec:** [`docs/superpowers/specs/2026-09-09-grimoire-slices-0-1-design.md`](../specs/2026-09-09-grimoire-slices-0-1-design.md) — section "Slice 0 — Execution foundation" (FR-0001 to FR-0008) and criteria CS-001 to CS-010, CS-058.

**Canon:** the norm lives in [`docs/requirements/`](../../requirements/) (`FR`, `NFR`, `CON`) and [`docs/CONSTITUTION.md`](../../CONSTITUTION.md) (`P1`–`P6`); the spec keeps the rationale and the `CS-xxx` criteria. When they diverge, the canon wins. Canon artifacts are written through the `kanon` skill. Index: [`AGENTS.md`](../../../AGENTS.md).

**Sibling plans:** [Slice 0.5](2026-09-09-slice-0-5-retrieval-measurement.md) · [Slice 1](2026-09-09-slice-1-read-path.md)

## Global Constraints

Values copied literally from the spec. Every task requirement implicitly includes this section.

- **Language and runtime:** TypeScript on Node.js. Floor fixed in this plan: Node.js 22 LTS, `"type": "module"` (ESM), `moduleResolution: "bundler"` turned off — use `"nodenext"`.
- **Operational store:** PostgreSQL, **mandatory in all modes**. No embedded or reduced alternative. Pinned version: PostgreSQL 17.
- **Migrations:** versioned, applied by the migrate role, with a record of which have already been applied, applicable incrementally over an existing store, with no manual intervention.
- **Credential verifier derivation:** Argon2 over a random secret of **32 bytes**.
- **Packaging and development:** containers, with **the same set of commands** in development and continuous integration — not equivalents maintained in parallel. The only dependency allowed on the developer's machine is the isolation mechanism (Docker).
- **Tests that depend on the store** run against a real, ephemeral PostgreSQL instance, **never** against a simulation or embedded substitute.
- **Query role (`query`):** does not access the operational store or the repository, and **has no credential for either of them** (CON-0001).
- **Plaintext secrets** are not persisted in any store, configuration file, artifact or log record (CON-0002). No secret embedded in the code; dependencies with permissive licenses (CON-0007).
- **Roles communicate** exclusively through interfaces internal to the artifact and through the work queue, **never through network calls between them** (FR-0002).
- **Code language:** English, entirely — identifiers, files, tables, columns, environment variables, commands, error messages, test names, commit messages and the documentation that lives in the system's repository, the canon included. The admin panel's visible copy is English too. The full convention, with the canonical names table, is in the spec's "Language convention" section; the working agreement is in `CONTRIBUTING.md`, "Language".
- **Canon IDs:** tests and commit messages cite canon IDs (`FR-nnnn`, `NFR-nnnn`, `CON-nnnn`, `OD-nnnn`); `CS-xxx` exist only in the spec and are never cited in code, tests, commit messages or documents the plan writes. A code comment exists only for a reason, a measurement (with origin and date, or `initial value, not measured; calibrate in <where>`), an external constraint or a non-local invariant, and may then carry the ID; it never paraphrases the requirement next to the ID. Principles this slice serves: `P2` (`CON-0002`, `CON-0007`) and `P6` (`CON-0006`, `CON-0001`).
- **Canon changes ride with the code:** a task whose code falls under a path of the "Code and documents that usually change together" table in `AGENTS.md` has a step that records the matching canon item through `kanon`, committed with the task. New items start as `draft` (glossary, `NFR`, `CON`) or `proposed` (ADR); promoting a status is the person's act.

---

## File Structure

| File | Responsibility |
| --- | --- |
| `package.json` | Dependencies and the scripts that make up the single verification command |
| `tsconfig.json` | ESM compilation for Node 22 |
| `vitest.config.ts` | Separation between the unit and integration suites |
| `Dockerfile` | Single image, `dev` and `prod` stages; no per-role variant |
| `compose.yaml` | `postgres` and `app` services; `app` is the entry point for every command |
| `.dependency-cruiser.cjs` | Architectural boundary rules of FR-0008 |
| `eslint.config.js` | Lint |
| `migrations/*.sql` | Versioned SQL migrations |
| `src/config/roles.ts` | Closed set of roles and the `GRIMOIRE_ROLES` parser |
| `src/config/env.ts` | Reading and validation of the environment configuration, including the refusal of credentials in the isolated `query` role |
| `src/db/postgres/types.ts` | Kysely `Database` interface — shared schema contract |
| `src/db/postgres/connection.ts` | Construction and shutdown of the `Kysely<Database>` |
| `src/queue/types.ts` | Queue types: item, state, handler, context |
| `src/queue/repository.ts` | Queue persistence operations |
| `src/queue/exclusion.ts` | Mutual exclusion by advisory lock |
| `src/queue/loop.ts` | Processing loop with claiming, transactional execution, failure with backoff, and store errors logged and retried |
| `src/roles/types.ts` | `ActiveRole`, the shape every long-running role returns |
| `src/roles/migrate/index.ts` | Migrate role: applies and exits |
| `src/roles/worker/index.ts` | Worker role: hosts the queue loop |
| `src/roles/admin/index.ts` | Admin role: Fastify server (only `/health` in this slice) |
| `src/roles/query/index.ts` | Query role: Fastify server (only `/health` in this slice) |
| `src/bootstrap.ts` | Composition of the requested roles and ordered shutdown |
| `src/main.ts` | Entry point |
| `src/credentials/verifier.ts` | Credential pair generation and secret checking (FR-0006); consumed by the command and, from Slice 1, by the serving roles |
| `src/cli/generate-credential.ts` | Credential pair generation command: only `main` |
| `tests/integration/support/ephemeral-db.ts` | Creation and teardown of the ephemeral database per test file |
| `tests/integration/support/test-effects.ts` | Test-only `test_effects` table, created by the tests that need it |
| `tests/integration/support/wait.ts` | Polling helpers `waitFor` and `waitForState` |
| `docs/operations/backup-restore.md` | How-to: back up and restore (FR-0007) |
| `.github/workflows/verify.yml` | Continuous integration, invoking the same commands |
| `pnpm-lock.yaml` | Lockfile, committed with every `package.json` change |
| `CONTRIBUTING.md` | Already exists (working agreement, not canon); gains the "Commands" section |
| `docs/requirements/non-functional.md` | Gains the configuration-surface constraint (Tasks 1 and 4) |
| `docs/decisions/adrs/` | First ADR (migration format) and `TEMPLATE.md` (Task 2); queue delivery semantics ADR (Task 3) |
| `docs/GLOSSARY.md` | `draft` rows for the terms this slice introduces (Tasks 1, 3 and 6) |

**Decomposition:** `src/db`, `src/queue` and `src/config` are role-less libraries — any role can import them if the boundary rules allow it. `src/roles/*` are the shells: each one wires up its dependencies and exposes only `start`/`stop`. This separation is what makes the `dependency-cruiser` rules expressible as directory paths.

---

## Task 1: Role configuration and the container development cycle

Delivers the role parser and, along with it, all the machinery needed to run a test — because the parser test is the first consumer of the container cycle. Covers FR-0001 (configuration part), FR-0005 and CS-006.

**Files:**
- Create: `package.json`, `pnpm-lock.yaml` (generated by the install in Step 2), `tsconfig.json`, `vitest.config.ts`, `Dockerfile`, `compose.yaml`, `.dockerignore`, `eslint.config.js`, `.gitignore`, `.github/workflows/verify.yml`
- Create: `src/config/roles.ts`
- Modify: `CONTRIBUTING.md` (append the "Commands" section; the file already exists), `docs/requirements/non-functional.md` (configuration-surface constraint), `docs/GLOSSARY.md` (`draft` row)
- Test: `tests/unit/config/roles.test.ts`

**Interfaces:**
- Consumes: nothing — first task.
- Produces:
  - `export const ROLES: readonly ['admin', 'worker', 'query', 'migrate']`
  - `export type Role = 'admin' | 'worker' | 'query' | 'migrate'`
  - `export function parseRoles(raw: string | undefined): ReadonlySet<Role>` — throws `Error` with a specific message on empty input or unknown role; `'all'` expands to the four.
  - Dependency install command, run by every task that changes `package.json`: `docker compose run --rm app pnpm install`
  - Verification command, valid from here on: `docker compose run --rm app pnpm verify`

- [ ] **Step 1: Create the package manifest and the compilation configuration**

`package.json`:

```json
{
  "name": "grimoire",
  "version": "0.1.0",
  "repository": { "type": "git", "url": "git+https://github.com/esliph/grimoire.git" },
  "private": true,
  "type": "module",
  "engines": { "node": ">=22" },
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "typecheck": "tsc -p tsconfig.json --noEmit",
    "lint": "eslint .",
    "boundaries": "depcruise src --config .dependency-cruiser.cjs",
    "test": "vitest run",
    "verify": "pnpm typecheck && pnpm lint && pnpm build && pnpm test"
  },
  "dependencies": {
    "@node-rs/argon2": "^2.0.2",
    "fastify": "^5.2.0",
    "kysely": "^0.27.5",
    "node-pg-migrate": "^7.9.0",
    "pg": "^8.13.1",
    "zod": "^3.24.1"
  },
  "devDependencies": {
    "@eslint/js": "^9.17.0",
    "@types/node": "^22.10.2",
    "@types/pg": "^8.11.10",
    "dependency-cruiser": "^16.9.0",
    "eslint": "^9.17.0",
    "typescript": "^5.7.2",
    "typescript-eslint": "^8.19.0",
    "vitest": "^3.0.0"
  },
  "packageManager": "pnpm@9.15.0"
}
```

Note that `verify` does not yet include `boundaries` — Task 5 adds it, together with the rules file. `verify` runs `build` before `test` because the tests that start a process execute `dist/`, which is ignored by git and absent from a clean checkout. There is no `migrate` script: the migrate role is the only way migrations are applied (Task 2).

`tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2023",
    "lib": ["ES2023"],
    "module": "nodenext",
    "moduleResolution": "nodenext",
    "outDir": "dist",
    "rootDir": ".",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "verbatimModuleSyntax": true,
    "skipLibCheck": true,
    "sourceMap": true,
    "declaration": false
  },
  "include": ["src/**/*.ts", "tests/**/*.ts", "vitest.config.ts", "scripts/**/*.ts"]
}
```

`vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // One ephemeral database per file: per-process isolation avoids name collision.
    pool: 'forks',
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
```

`eslint.config.js`:

```js
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'node_modules/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
);
```

`.gitignore`:

```
node_modules/
dist/
.env
*.log
```

- [ ] **Step 2: Create the image and the compose services**

`Dockerfile`:

```dockerfile
FROM node:22-bookworm-slim AS base
RUN corepack enable
WORKDIR /app

FROM base AS dev

FROM base AS prod
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm run build && pnpm prune --prod
CMD ["node", "dist/src/main.js"]
```

The `dev` stage carries no dependencies: the code comes in through the bind mount and `node_modules` is the named volume below, filled by `pnpm install`. A dependency change then takes one install command instead of an image rebuild, and the first install is what creates `pnpm-lock.yaml` — an install inside the image would need the lockfile before it exists. The `prod` stage installs from the committed lockfile only.

`compose.yaml`:

```yaml
name: grimoire

services:
  postgres:
    image: postgres:17-bookworm
    environment:
      POSTGRES_USER: grimoire
      POSTGRES_PASSWORD: grimoire
      POSTGRES_DB: grimoire
    # Data in memory: the instance is ephemeral by construction (FR-0005).
    tmpfs:
      - /var/lib/postgresql/data
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -U grimoire -d grimoire']
      interval: 2s
      timeout: 3s
      retries: 30

  app:
    build:
      context: .
      target: dev
    depends_on:
      postgres:
        condition: service_healthy
    environment:
      GRIMOIRE_POSTGRES_URL: postgres://grimoire:grimoire@postgres:5432/grimoire
      GRIMOIRE_ROLES: all
    volumes:
      - .:/app
      - node_modules:/app/node_modules
    working_dir: /app

volumes:
  node_modules:
```

`.dockerignore`:

```
node_modules
dist
.git
```

Install the dependencies into the `node_modules` volume; this first install creates the lockfile.

Run: `docker compose run --rm app pnpm install`
Expected: exit 0, and `pnpm-lock.yaml` now exists at the repository root.

- [ ] **Step 3: Record the single command in CONTRIBUTING.md and in continuous integration**

`CONTRIBUTING.md` already exists: it is the working agreement, not canon. Append this section at its end and change nothing else in the file:

```markdown
## Commands

The only dependency required on your machine is Docker. Do not install Node.js,
pnpm or PostgreSQL locally.

| What | Command |
| --- | --- |
| Install dependencies on a fresh checkout | `docker compose run --rm app pnpm install --frozen-lockfile` |
| Add or change a dependency; commit `pnpm-lock.yaml` with `package.json` | `docker compose run --rm app pnpm install` |
| Verify everything (the `verify` script of `package.json`) | `docker compose run --rm app pnpm verify` |
| Tear down and clean | `docker compose down -v` |

Continuous integration runs the first and the third line, from
`.github/workflows/verify.yml`.
```

`.github/workflows/verify.yml`:

```yaml
name: verify

on:
  push:
  pull_request:

jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: docker compose run --rm app pnpm install --frozen-lockfile
      - run: docker compose run --rm app pnpm verify
      - if: always()
        run: docker compose down -v
```

- [ ] **Step 4: Write the role parser test**

`tests/unit/config/roles.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { ROLES, parseRoles } from '../../../src/config/roles.js';

describe('parseRoles', () => {
  it('accepts a single role', () => {
    expect([...parseRoles('worker')]).toEqual(['worker']);
  });

  it('accepts several comma-separated roles, ignoring spaces', () => {
    expect([...parseRoles(' admin , worker ')].sort()).toEqual(['admin', 'worker']);
  });

  it('expands "all" into the four roles', () => {
    expect([...parseRoles('all')].sort()).toEqual([...ROLES].sort());
  });

  it('removes duplicates', () => {
    expect([...parseRoles('worker,worker')]).toEqual(['worker']);
  });

  it('rejects missing input naming the variable', () => {
    expect(() => parseRoles(undefined)).toThrow(/GRIMOIRE_ROLES/);
  });

  it('rejects empty input naming the variable', () => {
    expect(() => parseRoles('  ')).toThrow(/GRIMOIRE_ROLES/);
  });

  it('rejects an unknown role naming the value and the accepted ones', () => {
    expect(() => parseRoles('admin,frontend')).toThrow(/frontend.*admin, worker, query, migrate/s);
  });
});
```

- [ ] **Step 5: Run the test and confirm it fails**

Run: `docker compose run --rm app pnpm vitest run tests/unit/config/roles.test.ts`
Expected: FAIL — `Failed to resolve import "../../../src/config/roles.js"`

- [ ] **Step 6: Implement the parser**

`src/config/roles.ts`:

```ts
export const ROLES = ['admin', 'worker', 'query', 'migrate'] as const;

export type Role = (typeof ROLES)[number];

function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}

export function parseRoles(raw: string | undefined): ReadonlySet<Role> {
  const text = (raw ?? '').trim();
  if (text === '') {
    throw new Error(
      'GRIMOIRE_ROLES was not provided. Use "all" or a comma-separated list of: ' + ROLES.join(', '),
    );
  }

  if (text === 'all') {
    return new Set(ROLES);
  }

  const requested = text.split(',').map((part) => part.trim()).filter((part) => part !== '');
  const roles = new Set<Role>();
  for (const request of requested) {
    if (!isRole(request)) {
      throw new Error(`GRIMOIRE_ROLES contains the unknown role "${request}". Accepted: ${ROLES.join(', ')}`);
    }

    roles.add(request);
  }

  if (roles.size === 0) {
    throw new Error(`GRIMOIRE_ROLES named no role. Accepted: ${ROLES.join(', ')}`);
  }

  return roles;
}
```

- [ ] **Step 7: Run the single verification command**

Run: `docker compose run --rm app pnpm verify`
Expected: PASS — no type errors, no lint errors, the build succeeds, 7 tests passing

- [ ] **Step 8: Confirm criterion CS-006 from a clean state**

Run: `docker compose down -v && docker compose run --rm app pnpm install --frozen-lockfile && docker compose run --rm app pnpm verify`
Expected: PASS — the volume is recreated empty, the install uses only the committed lockfile, and the full cycle runs with Docker as the only machine dependency. Report the date and the result in the reply to the person; nothing is written to `CONTRIBUTING.md`, which is a working agreement and not a log.

- [ ] **Step 9: Record the configuration surface and the role term in the canon**

Through `kanon`, add to the "Constraints" section of `docs/requirements/non-functional.md` the next free `CON` ID, status `draft`, titled "The system is configured only through `GRIMOIRE_`-prefixed environment variables", with `Reason: CON-0004 — hosting modes vary only by configuration` and `Verified by: review`. No automated check verifies the constraint yet — `tests/unit/config/` does not, and `pg` reads `PG*` variables implicitly — so the item says review until one exists (for example `no-restricted-properties` on `process.env` outside `src/config`). Its body is a table that later tasks extend, one row per variable a role reads from its environment (`src/config/`, `src/bootstrap.ts`, role code); variables read only by tests, the bench or the reference client stay out:

| Variable | Read by | Required | Default |
| --- | --- | --- | --- |
| `GRIMOIRE_ROLES` | every process | yes | none — `all` or a comma-separated list of `admin`, `worker`, `query`, `migrate` |

Through `kanon`, also add a `draft` row to `docs/GLOSSARY.md`: Term `Role`, Name in code `Role` (`src/config/roles.ts`; closed set `admin`, `worker`, `query`, `migrate`), Source `FR-0001`. The Definition is left for the person: kanon does not invent definitions.

Expected: kanon reports the `CON` ID written, the glossary row added, and that every cited ID resolves.

- [ ] **Step 10: Commit**

```bash
git add package.json pnpm-lock.yaml tsconfig.json vitest.config.ts eslint.config.js Dockerfile compose.yaml .dockerignore .gitignore CONTRIBUTING.md .github/workflows/verify.yml src/config/roles.ts tests/unit/config/roles.test.ts docs/requirements/non-functional.md docs/GLOSSARY.md
git commit -m "feat: roles by configuration and containerized development cycle

FR-0001, FR-0005; adds the configuration-surface CON."
```

---

## Task 2: Operational store, versioned migrations and migrate role

Covers FR-0004, CS-005, CS-007 and CS-058. Delivers the Kysely connection, the first migration, the ephemeral database helper that the whole integration suite will use, and the migrate role that applies and exits.

**Files:**
- Create: `src/db/postgres/types.ts`, `src/db/postgres/connection.ts`, `src/roles/migrate/index.ts`, `src/main.ts`, `migrations/1757376000000_create-work-queue.sql`
- Create: `tests/integration/support/ephemeral-db.ts`, `tests/integration/migrations.test.ts`, `tests/integration/migrate-role.test.ts`
- Modify: `CONTRIBUTING.md` (one row in "Commands", Step 8)
- Create: `docs/decisions/adrs/0001-sql-migrations-with-node-pg-migrate.md`, `docs/decisions/adrs/TEMPLATE.md`

**Interfaces:**
- Consumes: nothing from previous tasks beyond compilation.
- Produces:
  - `export interface Database { work_items: WorkItemsTable; pgmigrations: PgMigrationsTable }`
  - `export type WorkItemState = 'pending' | 'running' | 'completed' | 'failed'`
  - `export function createDb(url: string): Kysely<Database>`
  - `export function closeDb(db: Kysely<Database>): Promise<void>`
  - `export async function runMigrateRole(url: string): Promise<void>` — applies the pending migrations through node-pg-migrate's programmatic `runner` and logs `migrations applied`; rejects with the runner's error on failure.
  - `export async function createEphemeralDb(): Promise<EphemeralDb>` where `EphemeralDb = { db: Kysely<Database>; url: string; destroy(): Promise<void> }`

- [ ] **Step 1: Write the migrations test and the migrate role test**

`tests/integration/migrations.test.ts`:

```ts
import { sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runMigrateRole } from '../../src/roles/migrate/index.js';
import { createEphemeralDb, type EphemeralDb } from './support/ephemeral-db.js';

describe('migrations', () => {
  let ephemeral: EphemeralDb;

  beforeAll(async () => {
    ephemeral = await createEphemeralDb();
  });

  afterAll(async () => {
    await ephemeral.destroy();
  });

  it('creates the queue table from an empty store (FR-0004)', async () => {
    const columns = await sql<{ column_name: string }>`
      SELECT column_name FROM information_schema.columns WHERE table_name = 'work_items'
    `.execute(ephemeral.db);

    expect(columns.rows.map((row) => row.column_name).sort()).toEqual(
      [
        'attempts',
        'available_at',
        'created_at',
        'finished_at',
        'id',
        'last_failure_reason',
        'payload',
        'project',
        'started_at',
        'state',
        'type',
        'updated_at',
      ].sort(),
    );
  });

  it('records which migrations were applied (FR-0004)', async () => {
    const applied = await ephemeral.db
      .selectFrom('pgmigrations')
      .select('name')
      .execute();

    expect(applied.length).toBeGreaterThan(0);
    expect(applied.some((row) => row.name.includes('create-work-queue'))).toBe(true);
  });

  it('is idempotent: applying again over an already migrated store changes nothing (FR-0004)', async () => {
    const before = await ephemeral.db.selectFrom('pgmigrations').select('name').execute();

    await runMigrateRole(ephemeral.url);

    const after = await ephemeral.db.selectFrom('pgmigrations').select('name').execute();
    expect(after.map((r) => r.name).sort()).toEqual(before.map((r) => r.name).sort());
  });
});
```

`tests/integration/migrate-role.test.ts`:

```ts
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createEphemeralDbWithoutMigrating, type EphemeralDb } from './support/ephemeral-db.js';

const run = promisify(execFile);

describe('migrate role', () => {
  let ephemeral: EphemeralDb;

  beforeAll(async () => {
    ephemeral = await createEphemeralDbWithoutMigrating();
  });

  afterAll(async () => {
    await ephemeral.destroy();
  });

  it('runs and terminates with exit code zero (FR-0001)', async () => {
    const result = await run(process.execPath, ['dist/src/main.js'], {
      env: { ...process.env, GRIMOIRE_ROLES: 'migrate', GRIMOIRE_POSTGRES_URL: ephemeral.url },
    });

    // execFile rejects on a non-zero exit code; getting here is the success.
    expect(result.stdout).toMatch(/migrations applied/i);
  });
});
```

- [ ] **Step 2: Run the tests and confirm they fail**

Run: `docker compose run --rm app pnpm vitest run tests/integration/`
Expected: FAIL — `Failed to resolve import`, naming `./support/ephemeral-db.js` or `../../src/roles/migrate/index.js`

- [ ] **Step 3: Write the initial migration**

`migrations/1757376000000_create-work-queue.sql`:

```sql
-- Up Migration

CREATE TYPE work_item_state AS ENUM ('pending', 'running', 'completed', 'failed');

CREATE TABLE work_items (
  id                  bigserial PRIMARY KEY,
  type                text NOT NULL,
  -- Null in this slice: the Project entity arrives in Slice 1, which adds the
  -- foreign key to projects(identifier) without altering this column.
  project             text NULL,
  state               work_item_state NOT NULL DEFAULT 'pending',
  attempts            integer NOT NULL DEFAULT 0,
  last_failure_reason text NULL,
  payload             jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  started_at          timestamptz NULL,
  finished_at         timestamptz NULL,
  -- Moment from which the item becomes eligible again. Supports the backoff
  -- between attempts without a separate scheduling table.
  available_at        timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT reason_cleared_on_completion
    CHECK (state <> 'completed' OR last_failure_reason IS NULL)
);

CREATE INDEX work_items_eligible
  ON work_items (available_at)
  WHERE state IN ('pending', 'failed');

CREATE INDEX work_items_by_project ON work_items (project, state);

-- Down Migration

DROP TABLE work_items;
DROP TYPE work_item_state;
```

The reason for the last failure survives the retry: FR-0003 exposes it per item, and an item goes `failed` → `pending` → `running` keeping it. Only completion clears it, which is all the constraint pins.

- [ ] **Step 4: Implement types, connection, migrate role and the ephemeral database helper**

`src/db/postgres/types.ts`:

```ts
import type { Generated, JSONColumnType } from 'kysely';

export type WorkItemState = 'pending' | 'running' | 'completed' | 'failed';

export interface WorkItemsTable {
  // bigserial: the pg driver returns int8 as a string. Do not convert to number.
  id: Generated<string>;
  type: string;
  project: string | null;
  state: Generated<WorkItemState>;
  attempts: Generated<number>;
  last_failure_reason: string | null;
  payload: JSONColumnType<Record<string, unknown>>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
  started_at: Date | null;
  finished_at: Date | null;
  available_at: Generated<Date>;
}

/** node-pg-migrate control table. Read in tests; never written by the code. */
export interface PgMigrationsTable {
  id: Generated<number>;
  name: string;
  run_on: Date;
}

export interface Database {
  work_items: WorkItemsTable;
  pgmigrations: PgMigrationsTable;
}
```

`src/db/postgres/connection.ts`:

```ts
import { Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';
import type { Database } from './types.js';

export function createDb(url: string): Kysely<Database> {
  return new Kysely<Database>({
    dialect: new PostgresDialect({
      pool: new pg.Pool({ connectionString: url, max: 10 }),
    }),
  });
}

export async function closeDb(db: Kysely<Database>): Promise<void> {
  await db.destroy();
}
```

`src/roles/migrate/index.ts`:

```ts
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runner } from 'node-pg-migrate';

function packageRoot(start: string): string {
  let directory = start;

  while (!existsSync(join(directory, 'package.json'))) {
    const parent = dirname(directory);
    if (parent === directory) {
      throw new Error(`no package.json above ${start}`);
    }

    directory = parent;
  }

  return directory;
}

// Source (src/) and compiled (dist/src/) files sit at different depths; the
// package root holds migrations/ in both.
const MIGRATIONS_DIR = join(packageRoot(dirname(fileURLToPath(import.meta.url))), 'migrations');

export async function runMigrateRole(url: string): Promise<void> {
  await runner({
    databaseUrl: url,
    dir: MIGRATIONS_DIR,
    direction: 'up',
    migrationsTable: 'pgmigrations',
  });

  console.log('migrations applied');
}
```

The role calls node-pg-migrate's programmatic `runner` instead of spawning `pnpm exec node-pg-migrate`: the production runtime then does not depend on the package manager or on the working directory, and the runner records applied migrations in the same `pgmigrations` table the CLI would use, so the ADR of Step 9 keeps its reason. The runner detects SQL migrations by their `.sql` extension.

`tests/integration/support/ephemeral-db.ts`:

```ts
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import type { Kysely } from 'kysely';
import { createDb } from '../../../src/db/postgres/connection.js';
import { runMigrateRole } from '../../../src/roles/migrate/index.js';
import type { Database } from '../../../src/db/postgres/types.js';

const BASE_URL = process.env.GRIMOIRE_POSTGRES_URL ?? 'postgres://grimoire:grimoire@postgres:5432/grimoire';

export type EphemeralDb = {
  db: Kysely<Database>;
  url: string;
  destroy(): Promise<void>;
};

async function create(migrate: boolean): Promise<EphemeralDb> {
  const name = `grimoire_test_${randomUUID().replaceAll('-', '')}`;

  const admin = new pg.Client({ connectionString: BASE_URL });
  await admin.connect();
  // Identifier generated from a UUID; no interpolation of external input.
  await admin.query(`CREATE DATABASE "${name}"`);
  await admin.end();

  const url = new URL(BASE_URL);
  url.pathname = `/${name}`;
  const urlText = url.toString();

  if (migrate) {
    await runMigrateRole(urlText);
  }

  const db = createDb(urlText);

  return {
    db,
    url: urlText,
    async destroy() {
      await db.destroy();
      const cleanup = new pg.Client({ connectionString: BASE_URL });
      await cleanup.connect();
      await cleanup.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
      await cleanup.end();
    },
  };
}

export const createEphemeralDb = (): Promise<EphemeralDb> => create(true);

export const createEphemeralDbWithoutMigrating = (): Promise<EphemeralDb> => create(false);
```

- [ ] **Step 5: Create the minimal entry point so the migrate role test can start a process**

`src/main.ts`:

```ts
import { parseRoles } from './config/roles.js';
import { runMigrateRole } from './roles/migrate/index.js';

const roles = parseRoles(process.env.GRIMOIRE_ROLES);

if (roles.has('migrate')) {
  const url = process.env.GRIMOIRE_POSTGRES_URL;
  if (url === undefined || url === '') {
    throw new Error('GRIMOIRE_POSTGRES_URL is required for the migrate role');
  }

  await runMigrateRole(url);
}
```

Task 4 replaces this file with the full bootstrap. Here only the migrate role exists, and the process ends on its own once the runner closes its connection.

- [ ] **Step 6: Build and run the integration tests**

Run: `docker compose run --rm app sh -c "pnpm build && pnpm vitest run tests/integration/"`
Expected: PASS — 4 tests (3 for migrations, 1 for the migrate role)

- [ ] **Step 7: Verify that the suite contains no embedded substitute (CS-007)**

Run: `docker compose run --rm app sh -c "grep -rEn 'pg-mem|sqlite|embedded-postgres|mock.*(pg|postgres)' tests/ src/db/ || echo 'no embedded substitute'"`
Expected: `no embedded substitute`

- [ ] **Step 8: Run the migrate role as an operator would, and record the command**

Run: `docker compose run --rm -e GRIMOIRE_ROLES=migrate app sh -c "pnpm build && node dist/src/main.js"`
Expected: exit 0, and `migrations applied` on stdout.

Then add this row to the "Commands" table of `CONTRIBUTING.md`, after the "Verify everything" row, and change nothing else:

```markdown
| Apply migrations to the compose store | `docker compose run --rm -e GRIMOIRE_ROLES=migrate app sh -c "pnpm build && node dist/src/main.js"` |
```

- [ ] **Step 9: Record the migration format as an ADR**

Through `kanon`, write the project's first ADR, `docs/decisions/adrs/0001-sql-migrations-with-node-pg-migrate.md` (the next free number, if the directory already holds one), together with `TEMPLATE.md` beside it. Status `proposed`, `scope: [migrations/, src/db/, src/roles/migrate/]`, `related: [FR-0004]`.

- Decision: versioned plain-SQL files named `<timestamp>_<name>.sql`, applied by node-pg-migrate's programmatic `runner` from the migrate role, with the `migrations/` directory resolved from the package root; the applied set is recorded in `pgmigrations`.
- Considered options: (a) the above; (b) TypeScript migrations through Kysely's own `Migrator`, which the stack already carries.
- Drivers, the reason (a) wins and `revisit-when`: this plan does not state them. Ask the person before writing them; with no answer, kanon writes `pending` and reports the ADR as incomplete.
- Confirmation: `tests/integration/migrations.test.ts`.

Expected: kanon reports the ADR number, `TEMPLATE.md` created, and `FR-0004` resolved.

- [ ] **Step 10: Commit**

```bash
git add migrations src/db src/roles/migrate src/main.ts tests/integration CONTRIBUTING.md docs/decisions/adrs
git commit -m "feat: operational store with versioned migrations and migrate role

FR-0001, FR-0004, FR-0005."
```

---

## Task 3: Durable work queue with mutual exclusion

Covers FR-0003 and CS-004. Delivers the queue library as a testable unit, independent of any role.

**Files:**
- Create: `src/queue/types.ts`, `src/queue/repository.ts`, `src/queue/exclusion.ts`, `src/queue/loop.ts`
- Create: `tests/integration/support/test-effects.ts`, `tests/integration/support/wait.ts`
- Create: the queue delivery semantics ADR in `docs/decisions/adrs/` (Step 1); Modify: `docs/GLOSSARY.md` (`draft` rows)
- Test: `tests/integration/queue/repository.test.ts`, `tests/integration/queue/exclusion.test.ts`, `tests/integration/queue/loop.test.ts`

**Interfaces:**
- Consumes: `createDb`, `Database`, `WorkItemState`, `WorkItemsTable` from `src/db/postgres/*`; `createEphemeralDb` from `tests/integration/support/ephemeral-db.js`.
- Produces:
  - `export type WorkItem = { id: string; type: string; project: string | null; state: WorkItemState; attempts: number; lastFailureReason: string | null; payload: Record<string, unknown> }`
  - `export type HandlerContext = { item: WorkItem; tx: Transaction<Database> }`
  - `export type Handler = (ctx: HandlerContext) => Promise<void>`
  - `export type HandlerRegistry = ReadonlyMap<string, Handler>`
  - `export function enqueue(db: Kysely<Database>, input: { type: string; project?: string | null; payload?: Record<string, unknown> }): Promise<string>`
  - `export function list(db: Kysely<Database>, filter?: { states?: readonly WorkItemState[] }): Promise<WorkItem[]>`
  - `export function resetRunning(db: Kysely<Database>): Promise<number>`
  - `export function promoteDueFailed(db: Kysely<Database>): Promise<number>`
  - `export const WORKER_LOCK_KEY = 4242424242`
  - `export function withExclusivity<T>(db: Kysely<Database>, body: (conn: Kysely<Database>) => Promise<T>): Promise<T | 'no-exclusivity'>`
  - `export type WorkLoop = { stop(): Promise<void> }`
  - `export function startWorkLoop(opts: { db: Kysely<Database>; handlers: HandlerRegistry; intervalMs?: number; backoffMs?: number; onStoreError?: (error: unknown) => void }): WorkLoop` — a store error is passed to `onStoreError` (default: logged to stderr), the loop waits `intervalMs` and tries again; the loop's promise never rejects.
  - Test support: `createTestEffects`, `clearTestEffects`, `recordEffect`, `countEffects` in `tests/integration/support/test-effects.ts`; `waitFor`, `waitForState` in `tests/integration/support/wait.ts`.

- [ ] **Step 1: Record the queue delivery semantics and the queue terms in the canon**

Decide the contract before the code that implements it, because Slice 1 writes its handlers against it. Through `kanon`, write the next free ADR, `docs/decisions/adrs/NNNN-work-queue-delivers-at-least-once.md`, status `proposed`, `scope: [src/queue/]`, `related: [FR-0003]`.

- Decision: the queue delivers each item at least once. Handlers must be idempotent. `HandlerContext.tx` exists to commit the handler's store effect, the item's completion and the next `enqueue` atomically; effects outside it — other connections, storage, git — repeat when an item is reprocessed after a crash or a failed attempt.
- Considered options: (a) the above; (b) exactly-once, with every effect written through `tx` — which no handler that fetches a repository or uploads an artifact can meet, since neither joins a database transaction.
- Drivers and `revisit-when`: ask the person before writing them; with no answer, kanon writes `pending` and reports the ADR as incomplete.
- Bad consequences: every handler author owns idempotence; a handler that does network I/O inside `tx` keeps a transaction open for its duration (a hypothesis, not measured).
- Confirmation: `tests/integration/queue/loop.test.ts`, `tests/integration/queue/process-crash.test.ts`.

Through `kanon`, also add `draft` rows to `docs/GLOSSARY.md`: Term `Work item`, Name in code `WorkItem` (`src/queue/types.ts`); Term `Work item state`, Name in code `WorkItemState` (`src/db/postgres/types.ts`; closed set `pending`, `running`, `completed`, `failed`). Source `FR-0003` for both; Definitions left for the person.

Expected: kanon reports the ADR number, the two glossary rows, and `FR-0003` resolved.

The tests prove "executed exactly once" through an observable, transactional effect: a `test_effects` table with one row per item, so a duplicate execution violates the primary key. The tests create that table themselves; it is not a migration, because the migrate role applies the migration chain in production and an applied migration only leaves through another migration.

`tests/integration/support/test-effects.ts`:

```ts
import { sql, type Kysely } from 'kysely';
import type { Database } from '../../../src/db/postgres/types.js';

export async function createTestEffects(db: Kysely<Database>): Promise<void> {
  await sql`CREATE TABLE test_effects (item_id bigint PRIMARY KEY)`.execute(db);
}

export async function clearTestEffects(db: Kysely<Database>): Promise<void> {
  await sql`DELETE FROM test_effects`.execute(db);
}

export async function recordEffect(db: Kysely<Database>, itemId: string): Promise<void> {
  await sql`INSERT INTO test_effects (item_id) VALUES (${itemId})`.execute(db);
}

export async function countEffects(db: Kysely<Database>): Promise<number> {
  const result = await sql<{ total: string }>`SELECT count(*)::text AS total FROM test_effects`.execute(db);
  return Number(result.rows[0]?.total);
}
```

`tests/integration/support/wait.ts`:

```ts
import type { Kysely } from 'kysely';
import type { Database, WorkItemState } from '../../../src/db/postgres/types.js';

export async function waitFor(condition: () => Promise<boolean>, timeoutMs = 10_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    if (await condition()) return;
    await new Promise((r) => setTimeout(r, 50));
  }

  throw new Error('condition not met within the deadline');
}

export async function waitForState(db: Kysely<Database>, state: WorkItemState): Promise<void> {
  await waitFor(async () => {
    const item = await db.selectFrom('work_items').select('id').where('state', '=', state).executeTakeFirst();
    return item !== undefined;
  });
}
```

- [ ] **Step 2: Write the queue repository tests**

`tests/integration/queue/repository.test.ts`:

```ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createEphemeralDb, type EphemeralDb } from '../support/ephemeral-db.js';
import { claim, enqueue, list, promoteDueFailed, resetRunning } from '../../../src/queue/repository.js';

describe('queue repository', () => {
  let ephemeral: EphemeralDb;

  beforeAll(async () => { ephemeral = await createEphemeralDb(); });
  afterAll(async () => { await ephemeral.destroy(); });
  beforeEach(async () => { await ephemeral.db.deleteFrom('work_items').execute(); });

  it('exposes type, project, state, attempts and last failure reason (FR-0003)', async () => {
    await enqueue(ephemeral.db, { type: 'sync', project: 'product-a' });

    const [item] = await list(ephemeral.db);

    expect(item).toMatchObject({
      type: 'sync',
      project: 'product-a',
      state: 'pending',
      attempts: 0,
      lastFailureReason: null,
    });
  });

  it('returns the payload as an object', async () => {
    await enqueue(ephemeral.db, { type: 'validate', payload: { files: ['a.md'] } });

    const [item] = await list(ephemeral.db);

    expect(item?.payload).toEqual({ files: ['a.md'] });
  });

  it('filters by state', async () => {
    await enqueue(ephemeral.db, { type: 'a' });
    await ephemeral.db.updateTable('work_items').set({ state: 'completed' }).execute();
    await enqueue(ephemeral.db, { type: 'b' });

    const pending = await list(ephemeral.db, { states: ['pending'] });

    expect(pending.map((i) => i.type)).toEqual(['b']);
  });

  it('resets items left running by a process crash', async () => {
    await enqueue(ephemeral.db, { type: 'a' });
    await ephemeral.db.updateTable('work_items').set({ state: 'running' }).execute();

    const count = await resetRunning(ephemeral.db);

    expect(count).toBe(1);
    expect((await list(ephemeral.db))[0]).toMatchObject({ state: 'pending', attempts: 1 });
  });

  it('promotes a failed item to pending when the backoff is due', async () => {
    await enqueue(ephemeral.db, { type: 'a' });
    await ephemeral.db
      .updateTable('work_items')
      .set({ state: 'failed', available_at: new Date(Date.now() - 1000) })
      .execute();

    const promoted = await promoteDueFailed(ephemeral.db);

    expect(promoted).toBe(1);
    expect((await list(ephemeral.db))[0]).toMatchObject({ state: 'pending' });
  });

  it('does not promote a failed item whose backoff is not due yet', async () => {
    await enqueue(ephemeral.db, { type: 'a' });
    await ephemeral.db
      .updateTable('work_items')
      .set({ state: 'failed', available_at: new Date(Date.now() + 60_000) })
      .execute();

    const promoted = await promoteDueFailed(ephemeral.db);

    expect(promoted).toBe(0);
  });

  it('keeps the last failure reason when a retried item is claimed again (FR-0003)', async () => {
    await enqueue(ephemeral.db, { type: 'a' });
    await ephemeral.db
      .updateTable('work_items')
      .set({ state: 'failed', last_failure_reason: 'remote unreachable', available_at: new Date(Date.now() - 1000) })
      .execute();
    await promoteDueFailed(ephemeral.db);

    const claimed = await claim(ephemeral.db);

    expect(claimed).toMatchObject({ state: 'running', lastFailureReason: 'remote unreachable' });
  });
});
```

- [ ] **Step 3: Run and confirm it fails**

Run: `docker compose run --rm app pnpm vitest run tests/integration/queue/repository.test.ts`
Expected: FAIL — `Failed to resolve import "../../../src/queue/repository.js"`

- [ ] **Step 4: Implement types and repository**

`src/queue/types.ts`:

```ts
import type { Kysely, Transaction } from 'kysely';
import type { Database, WorkItemState } from '../db/postgres/types.js';

export type WorkItem = {
  id: string;
  type: string;
  project: string | null;
  state: WorkItemState;
  attempts: number;
  lastFailureReason: string | null;
  payload: Record<string, unknown>;
};

export type HandlerContext = {
  item: WorkItem;
  // Commits with the item's completion. Effects outside it (other connections,
  // storage, git) repeat on reprocessing: handlers must be idempotent.
  tx: Transaction<Database>;
};

export type Handler = (ctx: HandlerContext) => Promise<void>;

export type HandlerRegistry = ReadonlyMap<string, Handler>;

export type QueueDb = Kysely<Database>;
```

`src/queue/repository.ts`:

```ts
import { sql } from 'kysely';
import type { WorkItemState } from '../db/postgres/types.js';
import type { QueueDb, WorkItem } from './types.js';

type RawRow = {
  id: string;
  type: string;
  project: string | null;
  state: WorkItemState;
  attempts: number;
  last_failure_reason: string | null;
  payload: Record<string, unknown>;
};

function toItem(row: RawRow): WorkItem {
  return {
    id: row.id,
    type: row.type,
    project: row.project,
    state: row.state,
    attempts: row.attempts,
    lastFailureReason: row.last_failure_reason,
    payload: row.payload,
  };
}

const COLUMNS = ['id', 'type', 'project', 'state', 'attempts', 'last_failure_reason', 'payload'] as const;

export async function enqueue(
  db: QueueDb,
  input: { type: string; project?: string | null; payload?: Record<string, unknown> },
): Promise<string> {
  const inserted = await db
    .insertInto('work_items')
    .values({
      type: input.type,
      project: input.project ?? null,
      payload: JSON.stringify(input.payload ?? {}),
      last_failure_reason: null,
    })
    .returning('id')
    .executeTakeFirstOrThrow();

  return inserted.id;
}

export async function list(
  db: QueueDb,
  filter?: { states?: readonly WorkItemState[] },
): Promise<WorkItem[]> {
  let query = db.selectFrom('work_items').select(COLUMNS).orderBy('id', 'asc');
  if (filter?.states !== undefined && filter.states.length > 0) {
    query = query.where('state', 'in', [...filter.states]);
  }

  const rows = await query.execute();
  return rows.map((row) => toItem(row as RawRow));
}

// Call only while holding withExclusivity: otherwise it resets items another
// process is still running.
export async function resetRunning(db: QueueDb): Promise<number> {
  const result = await db
    .updateTable('work_items')
    .set((eb) => ({
      state: 'pending' as const,
      attempts: eb('attempts', '+', 1),
      started_at: null,
      updated_at: new Date(),
    }))
    .where('state', '=', 'running')
    .executeTakeFirst();

  return Number(result.numUpdatedRows);
}

export async function promoteDueFailed(db: QueueDb): Promise<number> {
  const result = await db
    .updateTable('work_items')
    .set({ state: 'pending', updated_at: new Date() })
    .where('state', '=', 'failed')
    .where('available_at', '<=', new Date())
    .executeTakeFirst();

  return Number(result.numUpdatedRows);
}

export async function claim(db: QueueDb): Promise<WorkItem | null> {
  const rows = await sql<RawRow>`
    UPDATE work_items SET state = 'running', started_at = now(), updated_at = now()
    WHERE id = (
      SELECT id FROM work_items
      WHERE state = 'pending' AND available_at <= now()
      ORDER BY id ASC
      FOR UPDATE SKIP LOCKED
      LIMIT 1
    )
    RETURNING id, type, project, state, attempts, last_failure_reason, payload
  `.execute(db);

  const row = rows.rows[0];
  return row === undefined ? null : toItem(row);
}

export async function complete(tx: QueueDb, id: string): Promise<void> {
  await tx
    .updateTable('work_items')
    .set({ state: 'completed', finished_at: new Date(), updated_at: new Date(), last_failure_reason: null })
    .where('id', '=', id)
    .execute();
}

export async function fail(db: QueueDb, id: string, reason: string, backoffMs: number): Promise<void> {
  await db
    .updateTable('work_items')
    .set((eb) => ({
      state: 'failed' as const,
      attempts: eb('attempts', '+', 1),
      last_failure_reason: reason,
      available_at: new Date(Date.now() + backoffMs),
      updated_at: new Date(),
    }))
    .where('id', '=', id)
    .execute();
}
```

- [ ] **Step 5: Run and confirm it passes**

Run: `docker compose run --rm app pnpm vitest run tests/integration/queue/repository.test.ts`
Expected: PASS — 7 tests

- [ ] **Step 6: Write the mutual exclusion test**

`tests/integration/queue/exclusion.test.ts`:

```ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../../../src/db/postgres/connection.js';
import { withExclusivity } from '../../../src/queue/exclusion.js';
import { createEphemeralDb, type EphemeralDb } from '../support/ephemeral-db.js';

describe('background processing mutual exclusion', () => {
  let ephemeral: EphemeralDb;

  beforeAll(async () => { ephemeral = await createEphemeralDb(); });
  afterAll(async () => { await ephemeral.destroy(); });

  it('grants exclusivity to a single caller at a time (FR-0003)', async () => {
    const second = createDb(ephemeral.url);

    let secondResult: unknown;
    const first = await withExclusivity(ephemeral.db, async () => {
      secondResult = await withExclusivity(second, async () => 'entered');
      return 'entered';
    });

    await second.destroy();

    expect(first).toBe('entered');
    expect(secondResult).toBe('no-exclusivity');
  });

  it('releases exclusivity when it finishes, including on error', async () => {
    await expect(
      withExclusivity(ephemeral.db, async () => { throw new Error('failed'); }),
    ).rejects.toThrow('failed');

    expect(await withExclusivity(ephemeral.db, async () => 'entered')).toBe('entered');
  });
});
```

- [ ] **Step 7: Run and confirm it fails**

Run: `docker compose run --rm app pnpm vitest run tests/integration/queue/exclusion.test.ts`
Expected: FAIL — `Failed to resolve import "../../../src/queue/exclusion.js"`

- [ ] **Step 8: Implement mutual exclusion**

`src/queue/exclusion.ts`:

```ts
import { sql } from 'kysely';
import type { QueueDb } from './types.js';

export const WORKER_LOCK_KEY = 4242424242;

/**
 * Runs `body` while holding exclusivity, or returns 'no-exclusivity' if another
 * process already holds it. The advisory lock is session-scoped, so the body
 * runs inside `db.connection()`, which pins a single connection for the whole
 * duration — taking the lock from the pool without pinning the connection would
 * release it on any subsequent query that landed on another connection.
 */
export async function withExclusivity<T>(
  db: QueueDb,
  body: (connection: QueueDb) => Promise<T>,
): Promise<T | 'no-exclusivity'> {
  return db.connection().execute(async (connection) => {
    const acquired = await sql<{ pg_try_advisory_lock: boolean }>`
      SELECT pg_try_advisory_lock(${WORKER_LOCK_KEY})
    `.execute(connection);
    if (acquired.rows[0]?.pg_try_advisory_lock !== true) {
      return 'no-exclusivity';
    }

    try {
      return await body(connection);
    } finally {
      await sql`SELECT pg_advisory_unlock(${WORKER_LOCK_KEY})`.execute(connection);
    }
  });
}
```

- [ ] **Step 9: Run and confirm it passes**

Run: `docker compose run --rm app pnpm vitest run tests/integration/queue/exclusion.test.ts`
Expected: PASS — 2 tests

- [ ] **Step 10: Write the work loop test**

`tests/integration/queue/loop.test.ts`:

```ts
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createDb } from '../../../src/db/postgres/connection.js';
import { startWorkLoop } from '../../../src/queue/loop.js';
import { enqueue, list } from '../../../src/queue/repository.js';
import type { Handler } from '../../../src/queue/types.js';
import { createEphemeralDb, type EphemeralDb } from '../support/ephemeral-db.js';
import { clearTestEffects, countEffects, createTestEffects, recordEffect } from '../support/test-effects.js';
import { waitFor } from '../support/wait.js';

function missingDatabaseUrl(url: string): string {
  const missing = new URL(url);
  missing.pathname = '/grimoire_missing_database';
  return missing.toString();
}

describe('work loop', () => {
  let ephemeral: EphemeralDb;

  beforeAll(async () => {
    ephemeral = await createEphemeralDb();
    await createTestEffects(ephemeral.db);
  });

  afterAll(async () => { await ephemeral.destroy(); });

  beforeEach(async () => {
    await ephemeral.db.deleteFrom('work_items').execute();
    await clearTestEffects(ephemeral.db);
  });

  it('processes a pending item and records the effect exactly once', async () => {
    const record: Handler = async ({ item, tx }) => {
      await recordEffect(tx, item.id);
    };

    const loop = startWorkLoop({
      db: ephemeral.db,
      handlers: new Map([['record', record]]),
      intervalMs: 20,
    });

    await enqueue(ephemeral.db, { type: 'record' });
    await waitFor(async () => (await list(ephemeral.db, { states: ['completed'] })).length === 1);
    await loop.stop();

    expect(await countEffects(ephemeral.db)).toBe(1);
  });

  it('rolls back the effect of a failed attempt and keeps the failure reason across retries (FR-0003)', async () => {
    const crash: Handler = async ({ item, tx }) => {
      await recordEffect(tx, item.id);
      throw new Error('crashed after writing');
    };

    const loop = startWorkLoop({
      db: ephemeral.db,
      handlers: new Map([['crash', crash]]),
      intervalMs: 20,
      backoffMs: 50,
    });

    await enqueue(ephemeral.db, { type: 'crash' });
    await waitFor(async () => ((await list(ephemeral.db))[0]?.attempts ?? 0) >= 2);
    await loop.stop();

    const [item] = await list(ephemeral.db);
    expect(await countEffects(ephemeral.db)).toBe(0);
    expect(item?.lastFailureReason).toMatch(/crashed after writing/);
  });

  it('marks an item whose type has no handler as failed, with a specific reason', async () => {
    const loop = startWorkLoop({ db: ephemeral.db, handlers: new Map(), intervalMs: 20, backoffMs: 60_000 });

    await enqueue(ephemeral.db, { type: 'nonexistent' });
    await waitFor(async () => (await list(ephemeral.db, { states: ['failed'] })).length === 1);
    await loop.stop();

    const [item] = await list(ephemeral.db);
    expect(item?.lastFailureReason).toMatch(/nonexistent/);
  });

  it('only one of two instances processes (FR-0003)', async () => {
    const processedBy: string[] = [];
    const handler = (label: string): Handler => async ({ item, tx }) => {
      processedBy.push(label);
      await recordEffect(tx, item.id);
    };

    const first = startWorkLoop({
      db: ephemeral.db,
      handlers: new Map([['record', handler('first')]]),
      intervalMs: 20,
    });

    // Let the first one acquire exclusivity before bringing the second one up.
    await new Promise((r) => setTimeout(r, 200));

    const secondDb = createDb(ephemeral.url);
    const second = startWorkLoop({
      db: secondDb,
      handlers: new Map([['record', handler('second')]]),
      intervalMs: 20,
    });

    for (let i = 0; i < 5; i += 1) {
      await enqueue(ephemeral.db, { type: 'record' });
    }

    await waitFor(async () => (await list(ephemeral.db, { states: ['completed'] })).length === 5);
    await first.stop();
    await second.stop();
    await secondDb.destroy();

    expect(new Set(processedBy)).toEqual(new Set(['first']));
  });

  it('logs a store error and keeps polling instead of rejecting', async () => {
    const unreachable = createDb(missingDatabaseUrl(ephemeral.url));
    const errors: unknown[] = [];
    const loop = startWorkLoop({
      db: unreachable,
      handlers: new Map(),
      intervalMs: 20,
      onStoreError: (error) => errors.push(error),
    });

    await waitFor(async () => errors.length >= 2);
    await loop.stop();
    await unreachable.destroy();

    expect(errors.length).toBeGreaterThanOrEqual(2);
  });
});
```

The last test points the loop at a database that does not exist, so every pass fails to connect. It fails against a loop that lets the error escape: the first error would reject the loop's promise, `onStoreError` would never be called, and `waitFor` would time out.

- [ ] **Step 11: Run and confirm it fails**

Run: `docker compose run --rm app pnpm vitest run tests/integration/queue/loop.test.ts`
Expected: FAIL — `Failed to resolve import "../../../src/queue/loop.js"`

- [ ] **Step 12: Implement the work loop**

`src/queue/loop.ts`:

```ts
import { withExclusivity } from './exclusion.js';
import { claim, complete, fail, promoteDueFailed, resetRunning } from './repository.js';
import type { HandlerRegistry, QueueDb, WorkItem } from './types.js';

export type WorkLoop = { stop(): Promise<void> };

export type WorkLoopOptions = {
  db: QueueDb;
  handlers: HandlerRegistry;
  intervalMs?: number;
  backoffMs?: number;
  onStoreError?: (error: unknown) => void;
};

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

function logStoreError(error: unknown): void {
  console.error('work loop: store error; retrying after the poll interval', error);
}

async function runItem(
  connection: QueueDb,
  handlers: HandlerRegistry,
  item: WorkItem,
  backoffMs: number,
): Promise<void> {
  const handler = handlers.get(item.type);
  if (handler === undefined) {
    await fail(connection, item.id, `no handler registered for type "${item.type}"`, backoffMs);
    return;
  }

  try {
    await connection.transaction().execute(async (tx) => {
      await handler({ item, tx });
      await complete(tx, item.id);
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    await fail(connection, item.id, reason, backoffMs);
  }
}

export function startWorkLoop(options: WorkLoopOptions): WorkLoop {
  const intervalMs = options.intervalMs ?? 1_000;
  const backoffMs = options.backoffMs ?? 30_000;
  const onStoreError = options.onStoreError ?? logStoreError;
  let active = true;

  async function drain(connection: QueueDb): Promise<void> {
    await resetRunning(connection);

    while (active) {
      await promoteDueFailed(connection);

      const item = await claim(connection);
      if (item === null) {
        await sleep(intervalMs);
        continue;
      }

      await runItem(connection, options.handlers, item, backoffMs);
    }
  }

  const running = (async () => {
    while (active) {
      try {
        const outcome = await withExclusivity(options.db, drain);
        if (outcome === 'no-exclusivity' && active) {
          await sleep(intervalMs);
        }
      } catch (error) {
        onStoreError(error);
        await sleep(intervalMs);
      }
    }
  })();

  return {
    async stop() {
      active = false;
      await running;
    },
  };
}
```

Two choices in this block. A process without exclusivity waits and tries again without an error, because FR-0002 makes the absence of the background role a backlog, not a failure. A store error — a lost connection, an unreachable database — is logged and retried after the poll interval, as the person decided: nobody awaits `running` until `stop()`, so an error escaping it would be an unhandled rejection that ends the process, and on restart the same item would fail the same way.

- [ ] **Step 13: Run and confirm it passes**

Run: `docker compose run --rm app pnpm vitest run tests/integration/queue/loop.test.ts`
Expected: PASS — 5 tests

- [ ] **Step 14: Commit**

```bash
git add src/queue tests/integration/queue tests/integration/support docs/decisions/adrs docs/GLOSSARY.md
git commit -m "feat: durable work queue with mutual exclusion in the store

FR-0003."
```

---

## Task 4: Role bootstrap and the two topologies

Covers FR-0001, FR-0002, CS-001, CS-003 (runtime part) and the process-crash survival proof of CS-004.

**Files:**
- Create: `src/roles/types.ts`, `src/roles/admin/index.ts`, `src/roles/worker/index.ts`, `src/roles/query/index.ts`, `src/config/env.ts`, `src/bootstrap.ts`
- Modify: `src/main.ts` (replace with the full bootstrap), `compose.yaml` (topology profiles), `docs/requirements/non-functional.md` (configuration surface)
- Test: `tests/unit/config/env.test.ts`, `tests/integration/topologies.test.ts`, `tests/integration/queue/process-crash.test.ts`, `tests/integration/queue/slow-worker-support.ts`

**Interfaces:**
- Consumes: `parseRoles`, `Role`, `ROLES` from `src/config/roles.js`; `createDb`, `closeDb` from `src/db/postgres/connection.js`; `startWorkLoop`, `WorkLoop` from `src/queue/loop.js`; `runMigrateRole` from `src/roles/migrate/index.js`.
- Produces:
  - `export type Config = { roles: ReadonlySet<Role>; postgresUrl: string | null; adminPort: number; queryPort: number }`
  - `export function loadConfig(env: NodeJS.ProcessEnv): Config`
  - `export type ActiveRole = { name: Role; stop(): Promise<void> }` in `src/roles/types.ts`
  - `export async function startAdmin(opts: { port: number }): Promise<ActiveRole>`
  - `export async function startQuery(opts: { port: number }): Promise<ActiveRole>`
  - `export async function startWorker(opts: { db: Kysely<Database> }): Promise<ActiveRole>`
  - `export async function startProcess(config: Config): Promise<{ stop(): Promise<void> }>`

- [ ] **Step 1: Write the environment configuration test**

`tests/unit/config/env.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../../src/config/env.js';

const base = { GRIMOIRE_ROLES: 'all', GRIMOIRE_POSTGRES_URL: 'postgres://grimoire:grimoire@postgres:5432/grimoire' };

describe('loadConfig', () => {
  it('reads roles and the store URL', () => {
    const config = loadConfig(base);

    expect([...config.roles].sort()).toEqual(['admin', 'migrate', 'query', 'worker']);
    expect(config.postgresUrl).toBe(base.GRIMOIRE_POSTGRES_URL);
  });

  it('requires the store URL when a role that uses it is present', () => {
    expect(() => loadConfig({ GRIMOIRE_ROLES: 'worker' })).toThrow(/GRIMOIRE_POSTGRES_URL/);
  });

  it('does not require the store URL in the isolated query role (CON-0001)', () => {
    const config = loadConfig({ GRIMOIRE_ROLES: 'query' });

    expect(config.postgresUrl).toBeNull();
  });

  it('rejects the presence of the store URL in the isolated query role (CON-0001)', () => {
    expect(() =>
      loadConfig({ GRIMOIRE_ROLES: 'query', GRIMOIRE_POSTGRES_URL: 'postgres://grimoire:grimoire@postgres:5432/grimoire' }),
    ).toThrow(/GRIMOIRE_POSTGRES_URL/);
  });

  it('rejects the master key in the isolated query role (CON-0001)', () => {
    expect(() => loadConfig({ GRIMOIRE_ROLES: 'query', GRIMOIRE_MASTER_KEY: 'x' })).toThrow(/GRIMOIRE_MASTER_KEY/);
  });

  it('uses the default admin port', () => {
    const config = loadConfig(base);

    expect(config.adminPort).toBe(3000);
  });

  it('accepts a port override', () => {
    const config = loadConfig({ ...base, GRIMOIRE_ADMIN_PORT: '8080' });

    expect(config.adminPort).toBe(8080);
  });

  it('rejects a non-numeric port naming the variable', () => {
    expect(() => loadConfig({ ...base, GRIMOIRE_QUERY_PORT: 'abc' })).toThrow(/GRIMOIRE_QUERY_PORT/);
  });
});
```

- [ ] **Step 2: Run and confirm it fails**

Run: `docker compose run --rm app pnpm vitest run tests/unit/config/env.test.ts`
Expected: FAIL — `Failed to resolve import "../../../src/config/env.js"`

- [ ] **Step 3: Implement the environment configuration**

`src/config/env.ts`:

```ts
import { parseRoles, type Role } from './roles.js';

export type Config = {
  roles: ReadonlySet<Role>;
  /** Null only in the isolated query role, which does not reach the store (CON-0001). */
  postgresUrl: string | null;
  adminPort: number;
  queryPort: number;
};

function readPort(env: NodeJS.ProcessEnv, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;

  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0 || value > 65535) {
    throw new Error(`${name} must be a valid port number; received "${raw}"`);
  }

  return value;
}

const ROLES_USING_STORE: readonly Role[] = ['admin', 'worker', 'migrate'];

export function loadConfig(env: NodeJS.ProcessEnv): Config {
  const roles = parseRoles(env.GRIMOIRE_ROLES);
  const usesStore = ROLES_USING_STORE.some((role) => roles.has(role));

  if (!usesStore) {
    // Isolated query role: the absence of credentials is an architectural
    // guarantee (CON-0001), so their presence is a startup error, not tolerated
    // configuration.
    if (env.GRIMOIRE_POSTGRES_URL !== undefined && env.GRIMOIRE_POSTGRES_URL !== '') {
      throw new Error(
        'GRIMOIRE_POSTGRES_URL is present in a process that takes on only the query role. ' +
          'That role does not access the operational store (CON-0001); remove the variable.',
      );
    }
    if (env.GRIMOIRE_MASTER_KEY !== undefined && env.GRIMOIRE_MASTER_KEY !== '') {
      throw new Error(
        'GRIMOIRE_MASTER_KEY is present in a process that takes on only the query role. ' +
          'That role has no access to the encryption master key (CON-0001); remove the variable.',
      );
    }
  }

  const postgresUrl = usesStore ? (env.GRIMOIRE_POSTGRES_URL ?? '') : null;
  if (usesStore && postgresUrl === '') {
    throw new Error('GRIMOIRE_POSTGRES_URL is required for the admin, worker and migrate roles');
  }

  return {
    roles,
    postgresUrl,
    adminPort: readPort(env, 'GRIMOIRE_ADMIN_PORT', 3000),
    queryPort: readPort(env, 'GRIMOIRE_QUERY_PORT', 3001),
  };
}
```

- [ ] **Step 4: Run and confirm it passes**

Run: `docker compose run --rm app pnpm vitest run tests/unit/config/env.test.ts`
Expected: PASS — 8 tests

- [ ] **Step 5: Write the test for the two topologies**

`tests/integration/topologies.test.ts`:

```ts
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.js';
import { startProcess } from '../../src/bootstrap.js';
import { enqueue, list } from '../../src/queue/repository.js';
import { createEphemeralDb, type EphemeralDb } from './support/ephemeral-db.js';

describe('role topologies', () => {
  let ephemeral: EphemeralDb;

  beforeAll(async () => { ephemeral = await createEphemeralDb(); });
  afterAll(async () => { await ephemeral.destroy(); });

  it('single instance brings up every long-running role in the same process (FR-0001, OD-0005)', async () => {
    const proc = await startProcess(
      loadConfig({
        GRIMOIRE_ROLES: 'admin,worker,query',
        GRIMOIRE_POSTGRES_URL: ephemeral.url,
        GRIMOIRE_ADMIN_PORT: '13000',
        GRIMOIRE_QUERY_PORT: '13001',
      }),
    );

    const admin = await fetch('http://127.0.0.1:13000/health');
    const query = await fetch('http://127.0.0.1:13001/health');

    expect(admin.status).toBe(200);
    expect(query.status).toBe(200);
    expect(await query.json()).toMatchObject({ role: 'query' });

    await proc.stop();
  });

  it('distributed mode: shutting down background processing accumulates work with no error in another role (FR-0002)', async () => {
    const serving = await startProcess(
      loadConfig({
        GRIMOIRE_ROLES: 'admin',
        GRIMOIRE_POSTGRES_URL: ephemeral.url,
        GRIMOIRE_ADMIN_PORT: '13010',
      }),
    );

    await enqueue(ephemeral.db, { type: 'record' });

    const response = await fetch('http://127.0.0.1:13010/health');
    expect(response.status).toBe(200);

    const pending = await list(ephemeral.db, { states: ['pending'] });
    expect(pending.length).toBeGreaterThanOrEqual(1);

    await serving.stop();
    await ephemeral.db.deleteFrom('work_items').execute();
  });

  it('isolated query role starts with no store credential at all (CON-0001)', async () => {
    const proc = await startProcess(
      loadConfig({ GRIMOIRE_ROLES: 'query', GRIMOIRE_QUERY_PORT: '13020' }),
    );

    const response = await fetch('http://127.0.0.1:13020/health');
    expect(response.status).toBe(200);

    await proc.stop();
  });
});
```

- [ ] **Step 6: Run and confirm it fails**

Run: `docker compose run --rm app pnpm vitest run tests/integration/topologies.test.ts`
Expected: FAIL — `Failed to resolve import "../../src/bootstrap.js"`

- [ ] **Step 7: Implement the long-running roles and the bootstrap**

`ActiveRole` lives outside every role directory from the start, so no role imports another to share it (FR-0002, and the Task 5 rule).

`src/roles/types.ts`:

```ts
import type { Role } from '../config/roles.js';

export type ActiveRole = { name: Role; stop(): Promise<void> };
```

In this slice the admin and query servers expose only `GET /health`, returning `{ role, status }`. No FR states what a health endpoint exposes or to whom: that is open as OD-0005, and this endpoint is its interim, cited in the test that pins it. Slice 1 adds the FR-0040 API to the admin server and the MCP transport to the query server.

`src/roles/admin/index.ts`:

```ts
import Fastify from 'fastify';
import type { ActiveRole } from '../types.js';

export async function startAdmin(options: { port: number }): Promise<ActiveRole> {
  const app = Fastify({ logger: true });

  app.get('/health', async () => ({ role: 'admin', status: 'ok' }));

  await app.listen({ port: options.port, host: '0.0.0.0' });

  return {
    name: 'admin',
    async stop() { await app.close(); },
  };
}
```

`src/roles/query/index.ts`:

```ts
import Fastify from 'fastify';
import type { ActiveRole } from '../types.js';

export async function startQuery(options: { port: number }): Promise<ActiveRole> {
  const app = Fastify({ logger: true });

  app.get('/health', async () => ({ role: 'query', status: 'ok' }));

  await app.listen({ port: options.port, host: '0.0.0.0' });

  return {
    name: 'query',
    async stop() { await app.close(); },
  };
}
```

`src/roles/worker/index.ts`:

```ts
import type { Kysely } from 'kysely';
import type { Database } from '../../db/postgres/types.js';
import { startWorkLoop } from '../../queue/loop.js';
import type { HandlerRegistry } from '../../queue/types.js';
import type { ActiveRole } from '../types.js';

export async function startWorker(options: {
  db: Kysely<Database>;
  handlers?: HandlerRegistry;
}): Promise<ActiveRole> {
  const loop = startWorkLoop({
    db: options.db,
    handlers: options.handlers ?? new Map(),
  });

  return {
    name: 'worker',
    async stop() { await loop.stop(); },
  };
}
```

`src/bootstrap.ts`:

```ts
import type { Config } from './config/env.js';
import { createDb, closeDb } from './db/postgres/connection.js';
import { startAdmin } from './roles/admin/index.js';
import { runMigrateRole } from './roles/migrate/index.js';
import { startQuery } from './roles/query/index.js';
import type { ActiveRole } from './roles/types.js';
import { startWorker } from './roles/worker/index.js';

export type Process = { stop(): Promise<void> };

export async function startProcess(config: Config): Promise<Process> {
  if (config.roles.has('migrate')) {
    if (config.postgresUrl === null) {
      throw new Error('the migrate role requires GRIMOIRE_POSTGRES_URL');
    }

    await runMigrateRole(config.postgresUrl);
  }

  const needsDb = config.roles.has('admin') || config.roles.has('worker');
  const db = needsDb && config.postgresUrl !== null ? createDb(config.postgresUrl) : null;

  const active: ActiveRole[] = [];

  if (config.roles.has('admin')) {
    active.push(await startAdmin({ port: config.adminPort }));
  }

  if (config.roles.has('query')) {
    active.push(await startQuery({ port: config.queryPort }));
  }

  if (config.roles.has('worker')) {
    if (db === null) throw new Error('the worker role requires GRIMOIRE_POSTGRES_URL');
    active.push(await startWorker({ db }));
  }

  return {
    async stop() {
      for (const role of [...active].reverse()) {
        await role.stop();
      }

      if (db !== null) await closeDb(db);
    },
  };
}
```

`src/main.ts` (replaces the content from Task 2):

```ts
import { loadConfig } from './config/env.js';
import { startProcess } from './bootstrap.js';

const config = loadConfig(process.env);
const proc = await startProcess(config);

const migrateOnly = config.roles.size === 1 && config.roles.has('migrate');
if (migrateOnly) {
  await proc.stop();
  process.exit(0);
}

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    void proc.stop().then(() => process.exit(0));
  });
}
```

- [ ] **Step 8: Run and confirm it passes**

Run: `docker compose run --rm app sh -c "pnpm build && pnpm vitest run tests/integration/topologies.test.ts"`
Expected: PASS — 3 tests

- [ ] **Step 9: Write the process crash test**

`tests/integration/queue/process-crash.test.ts`:

```ts
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { enqueue } from '../../../src/queue/repository.js';
import { createEphemeralDb, type EphemeralDb } from '../support/ephemeral-db.js';
import { clearTestEffects, countEffects, createTestEffects } from '../support/test-effects.js';
import { waitForState } from '../support/wait.js';

const WORKER_PATH = 'dist/tests/integration/queue/slow-worker-support.js';

function startSlowWorker(url: string, extraEnv: Record<string, string> = {}): ChildProcess {
  return spawn(process.execPath, [WORKER_PATH], {
    env: { ...process.env, GRIMOIRE_POSTGRES_URL: url, ...extraEnv },
    stdio: 'inherit',
  });
}

async function stopWorker(worker: ChildProcess, signal: NodeJS.Signals): Promise<void> {
  const exited = once(worker, 'exit');
  worker.kill(signal);
  await exited;
}

async function crashWhileRunning(ephemeral: EphemeralDb): Promise<void> {
  await enqueue(ephemeral.db, { type: 'slow' });
  const worker = startSlowWorker(ephemeral.url);
  await waitForState(ephemeral.db, 'running');
  await stopWorker(worker, 'SIGKILL');
}

describe('process crash survival', () => {
  let ephemeral: EphemeralDb;

  beforeAll(async () => {
    ephemeral = await createEphemeralDb();
    await createTestEffects(ephemeral.db);
  });

  afterAll(async () => { await ephemeral.destroy(); });

  beforeEach(async () => {
    await ephemeral.db.deleteFrom('work_items').execute();
    await clearTestEffects(ephemeral.db);
  });

  it('leaves no effect of an item interrupted by SIGKILL (FR-0003)', async () => {
    await enqueue(ephemeral.db, { type: 'slow' });
    const worker = startSlowWorker(ephemeral.url);
    await waitForState(ephemeral.db, 'running');

    await stopWorker(worker, 'SIGKILL');

    expect(await countEffects(ephemeral.db)).toBe(0);
  });

  it('completes an item interrupted by SIGKILL exactly once after a restart (FR-0003)', async () => {
    await crashWhileRunning(ephemeral);

    const restarted = startSlowWorker(ephemeral.url, { GRIMOIRE_NO_WAIT: '1' });
    await waitForState(ephemeral.db, 'completed');
    await stopWorker(restarted, 'SIGTERM');

    expect(await countEffects(ephemeral.db)).toBe(1);
  });
});
```

`tests/integration/queue/slow-worker-support.ts`:

```ts
import { createDb } from '../../../src/db/postgres/connection.js';
import { startWorkLoop } from '../../../src/queue/loop.js';
import type { Handler } from '../../../src/queue/types.js';
import { recordEffect } from '../support/test-effects.js';

const db = createDb(process.env.GRIMOIRE_POSTGRES_URL as string);
const noWait = process.env.GRIMOIRE_NO_WAIT === '1';

const slow: Handler = async ({ item, tx }) => {
  await recordEffect(tx, item.id);

  if (!noWait) {
    // Stays inside the transaction, waiting for the test's SIGKILL.
    await new Promise((r) => setTimeout(r, 60_000));
  }
};

const loop = startWorkLoop({ db, handlers: new Map([['slow', slow]]), intervalMs: 20 });

process.on('SIGTERM', () => {
  void loop.stop().then(() => db.destroy()).then(() => process.exit(0));
});
```

- [ ] **Step 10: Run and confirm it passes**

Run: `docker compose run --rm app sh -c "pnpm build && pnpm vitest run tests/integration/queue/process-crash.test.ts"`
Expected: PASS — 2 tests. The killed attempt leaves no row in `test_effects`; after the restart the item is reprocessed and `test_effects` has exactly one row.

- [ ] **Step 11: Add topology profiles to compose for CS-001**

Add to `compose.yaml`:

```yaml
  # Distributed topology: same image, roles separated by configuration.
  admin:
    profiles: ['distributed']
    build: { context: ., target: prod }
    depends_on: { postgres: { condition: service_healthy } }
    environment:
      GRIMOIRE_ROLES: admin
      GRIMOIRE_POSTGRES_URL: postgres://grimoire:grimoire@postgres:5432/grimoire
    ports: ['3000:3000']

  worker:
    profiles: ['distributed']
    build: { context: ., target: prod }
    depends_on: { postgres: { condition: service_healthy } }
    environment:
      GRIMOIRE_ROLES: worker
      GRIMOIRE_POSTGRES_URL: postgres://grimoire:grimoire@postgres:5432/grimoire

  query:
    profiles: ['distributed']
    build: { context: ., target: prod }
    # No GRIMOIRE_POSTGRES_URL and no GRIMOIRE_MASTER_KEY (CON-0001).
    environment:
      GRIMOIRE_ROLES: query
    ports: ['3001:3001']
```

- [ ] **Step 12: Verify CS-002 by inspecting the environment of the running process**

Run:
```bash
docker compose --profile distributed up -d
docker compose exec query printenv | grep -E 'GRIMOIRE_POSTGRES_URL|GRIMOIRE_MASTER_KEY' || echo 'absent, as CON-0001 requires'
docker compose --profile distributed down -v
```
Expected: `absent, as CON-0001 requires`. Report the result in the reply to the person.

- [ ] **Step 13: Extend the configuration surface in the canon**

Through `kanon`, add these rows to the variable table of the configuration-surface `CON` written in Task 1, Step 9. `GRIMOIRE_NO_WAIT` stays out: only the test support file reads it.

| Variable | Read by | Required | Default |
| --- | --- | --- | --- |
| `GRIMOIRE_POSTGRES_URL` | `admin`, `worker`, `migrate` | yes for those roles; refused at startup in a process that takes on only `query` (`CON-0001`) | none |
| `GRIMOIRE_ADMIN_PORT` | `admin` | no | `3000` |
| `GRIMOIRE_QUERY_PORT` | `query` | no | `3001` |
| `GRIMOIRE_MASTER_KEY` | — in this slice; refused at startup in a process that takes on only `query` (`CON-0001`) | no | none |

Expected: kanon reports the rows added to the same `CON` ID.

- [ ] **Step 14: Commit**

```bash
git add src/config/env.ts src/roles src/bootstrap.ts src/main.ts compose.yaml tests/unit/config/env.test.ts tests/integration/topologies.test.ts tests/integration/queue/process-crash.test.ts tests/integration/queue/slow-worker-support.ts docs/requirements/non-functional.md
git commit -m "feat: role bootstrap by configuration in both topologies

FR-0001, FR-0002, FR-0003, CON-0001; GET /health is the OD-0005 interim.
Extends the configuration-surface CON."
```

---

## Task 5: Architectural boundary checks in continuous integration

Covers FR-0008, CON-0006, CS-010 and the static part of CS-003. The task exists separately only because a reviewer can legitimately approve the bootstrap and reject the rules — or the other way around.

**Files:**
- Create: `.dependency-cruiser.cjs`
- Modify: `package.json` (`boundaries` in the `verify` script; `undici` dev dependency), `pnpm-lock.yaml`, `eslint.config.js` (no global `fetch` in roles), `.gitignore` (planted violation files)
- Test: `tests/integration/boundaries.test.ts`

**Interfaces:**
- Consumes: the `src/roles/*`, `src/db/postgres/*`, `src/queue/*` directory structure produced by Tasks 2 to 4.
- Produces: the `pnpm boundaries` command, and the guarantee that `pnpm verify` fails on a boundary violation.

- [ ] **Step 1: Write the test that proves a violation fails verification**

`tests/integration/boundaries.test.ts`:

```ts
import { execFile } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it } from 'vitest';

const run = promisify(execFile);
const runBoundaries = () => run('pnpm', ['boundaries'], { cwd: process.cwd() });
const runLint = (path: string) => run('pnpm', ['exec', 'eslint', path], { cwd: process.cwd() });

const QUERY_ROLE = join('src', 'roles', 'query');

const planted: string[] = [];

function plantViolation(directory: string, name: string, content: string): string {
  const path = join(directory, `__violation-${name}.ts`);
  writeFileSync(path, content, 'utf8');
  planted.push(path);
  return path;
}

afterEach(() => {
  for (const path of planted.splice(0)) {
    rmSync(path, { force: true });
  }
});

describe('architectural boundaries', () => {
  it('passes on the current tree', async () => {
    await expect(runBoundaries()).resolves.toBeDefined();
  });

  it('fails the query role depending on the operational store (FR-0008)', async () => {
    plantViolation(
      QUERY_ROLE,
      'store',
      "import { createDb } from '../../db/postgres/connection.js';\nexport const use = createDb;\n",
    );

    await expect(runBoundaries()).rejects.toMatchObject({ code: expect.any(Number) });
  });

  it('fails the query role depending on the PostgreSQL driver (CON-0001)', async () => {
    plantViolation(QUERY_ROLE, 'driver', "import pg from 'pg';\nexport const client = pg.Client;\n");

    await expect(runBoundaries()).rejects.toMatchObject({ code: expect.any(Number) });
  });

  it('fails one role importing another (FR-0002)', async () => {
    plantViolation(
      QUERY_ROLE,
      'role',
      "import { startWorker } from '../worker/index.js';\nexport const use = startWorker;\n",
    );

    await expect(runBoundaries()).rejects.toMatchObject({ code: expect.any(Number) });
  });

  it('fails one role using an HTTP client package to talk to another role (FR-0002)', async () => {
    plantViolation(QUERY_ROLE, 'http-client', "import { request } from 'undici';\nexport const call = request;\n");

    await expect(runBoundaries()).rejects.toMatchObject({ code: expect.any(Number) });
  });

  it('fails one role using a Node network module (FR-0002)', async () => {
    plantViolation(QUERY_ROLE, 'core-network', "import { request } from 'node:http';\nexport const call = request;\n");

    await expect(runBoundaries()).rejects.toMatchObject({ code: expect.any(Number) });
  });

  it('fails one role calling the global fetch (FR-0002)', async () => {
    const path = plantViolation(QUERY_ROLE, 'fetch', "export const call = () => fetch('http://worker:3000/');\n");

    await expect(runLint(path)).rejects.toMatchObject({ code: expect.any(Number) });
  });
});
```

Planted files carry the `__violation-` prefix, which `.gitignore` ignores: `src/` is the dev bind mount, so a run killed before `afterEach` leaves the file in the working tree, and the commit step of this task adds `src/roles`. Add the line to `.gitignore`:

```
__violation-*.ts
```

The global `fetch` of Node 22 is not an import, so no dependency-cruiser rule sees it; ESLint does. Add this entry at the end of the array in `eslint.config.js`:

```js
  {
    files: ['src/roles/**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'Roles never call each other over the network (FR-0002).' },
      ],
    },
  },
```

Add `undici` to `devDependencies` in `package.json` — the test needs the module to resolve so the HTTP client rule fires:

```json
"undici": "^7.2.0"
```

Run: `docker compose run --rm app pnpm install`
Expected: exit 0, and `pnpm-lock.yaml` now lists `undici`.

- [ ] **Step 2: Run and confirm it fails**

Run: `docker compose run --rm app pnpm vitest run tests/integration/boundaries.test.ts`
Expected: FAIL — `pnpm boundaries` fails because `.dependency-cruiser.cjs` is missing

- [ ] **Step 3: Write the boundary rules**

`.dependency-cruiser.cjs`:

```js
module.exports = {
  forbidden: [
    {
      name: 'query-no-operational-store',
      comment:
        'FR-0001: the read query serving role does not access the operational store.',
      severity: 'error',
      from: { path: '^src/roles/query' },
      to: { path: '^src/(db/postgres|queue|projects|sync|publishing/pointer)' },
    },
    {
      name: 'query-no-store-driver',
      comment: 'CON-0001: the query role holds no store credential and no store client.',
      severity: 'error',
      from: { path: '^src/roles/query' },
      to: { path: '(^|/)node_modules/(@types/)?(pg|kysely|node-pg-migrate)/' },
    },
    {
      name: 'query-no-repository',
      comment: 'FR-0001: only the background role accesses documentation repositories.',
      severity: 'error',
      from: { path: '^src/roles/query' },
      to: { path: '^src/git' },
    },
    {
      name: 'serving-roles-no-cipher',
      comment: 'CON-0001: the serving roles have no access to the encryption master key.',
      severity: 'error',
      from: { path: '^src/roles/(query|admin)' },
      to: { path: '^src/projects/cipher', reachable: true },
    },
    {
      name: 'roles-do-not-import-each-other',
      comment: 'FR-0002: roles communicate through internal interfaces and the queue, never with each other.',
      severity: 'error',
      from: { path: '^src/roles/([^/]+)/' },
      to: { path: '^src/roles/[^/]+/', pathNot: '^src/roles/$1/' },
    },
    {
      name: 'roles-no-http-client',
      comment: 'FR-0002: no role calls another over an internal network.',
      severity: 'error',
      from: { path: '^src/roles' },
      to: { path: '(^|/)node_modules/(undici|axios|node-fetch|got|superagent|ky)/' },
    },
    {
      name: 'roles-no-core-network',
      comment: 'FR-0002: no role calls another over an internal network.',
      severity: 'error',
      from: { path: '^src/roles' },
      to: { dependencyTypes: ['core'], path: '^(node:)?(http|https|http2|net)$' },
    },
    {
      name: 'no-circular-dependency',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    tsConfig: { fileName: 'tsconfig.json' },
    tsPreCompilationDeps: true,
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '\\.test\\.ts$' },
  },
};
```

Why the rules read this way:

- `roles-do-not-import-each-other` targets `^src/roles/[^/]+/`, a file inside another role's directory, so `src/roles/types.ts` — shared by every role since Task 4 — is not a violation. With `tsPreCompilationDeps: true` an `import type` counts as a dependency.
- The package rules match the resolved path under `node_modules`, because dependency-cruiser resolves `pg` to `node_modules/.pnpm/pg@…/node_modules/pg/…` and a `^pg` pattern never fires. They carry no `dependencyTypes`, because `undici` is a dev dependency (`npm-dev`) and an `npm` filter would miss it; the `node_modules` path already restricts the match to installed packages.
- `roles-no-core-network` covers `node:http` and its siblings, which are core modules, not packages. The global `fetch` is covered by ESLint (Step 1).
- `serving-roles-no-cipher` uses `reachable: true`, so an indirect path through a re-exporting module fails as well as a direct import.

- [ ] **Step 4: Wire the boundaries into the single verification command**

In `package.json`, change the script:

```json
"verify": "pnpm typecheck && pnpm lint && pnpm boundaries && pnpm build && pnpm test"
```

- [ ] **Step 5: Run and confirm it passes**

Run: `docker compose run --rm app pnpm vitest run tests/integration/boundaries.test.ts`
Expected: PASS — 7 tests. The first proves the current tree is clean; the next six prove that each violation fails.

- [ ] **Step 6: Run the full verification**

Run: `docker compose run --rm app pnpm verify`
Expected: PASS

- [ ] **Step 7: Commit**

```bash
git add .dependency-cruiser.cjs package.json pnpm-lock.yaml eslint.config.js .gitignore tests/integration/boundaries.test.ts
git commit -m "feat: automated verification of architectural boundaries

FR-0002, FR-0008, CON-0001, CON-0006."
```

---

## Task 6: Profile credential generation command

Covers FR-0006, CS-008 and CON-0002.

**Files:**
- Create: `src/credentials/verifier.ts`, `src/cli/generate-credential.ts`, `src/cli/main-generate-credential.ts`
- Modify: `package.json` (`generate-credential` script), `.dependency-cruiser.cjs` (one rule), `tests/integration/boundaries.test.ts` (one case), `docs/GLOSSARY.md` (`draft` rows)
- Test: `tests/unit/credentials/verifier.test.ts`, `tests/integration/secret-not-persisted.test.ts`

**Interfaces:**
- Consumes: nothing from previous tasks.
- Produces, in `src/credentials/verifier.ts`:
  - `export type CredentialPair = { secret: string; verifier: string }`
  - `export async function generateCredentialPair(): Promise<CredentialPair>` — secret of 32 random bytes in base64url; Argon2id verifier.
  - `export async function checkSecret(secret: string, verifier: string): Promise<boolean>`
- Produces, in `src/cli/generate-credential.ts`: `export async function main(): Promise<void>`
- Command: `docker compose run --rm app pnpm generate-credential`

Generation and checking live in `src/credentials/`, not in the command: the command is one consumer, and from Slice 1 the `query` and `admin` roles check secrets too. A serving role importing from `src/cli/` would point the dependency the wrong way.

- [ ] **Step 1: Write the test**

`tests/unit/credentials/verifier.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { checkSecret, generateCredentialPair } from '../../../src/credentials/verifier.js';

describe('generateCredentialPair', () => {
  it('generates a secret with 32 bytes of entropy', async () => {
    const { secret } = await generateCredentialPair();

    expect(Buffer.from(secret, 'base64url')).toHaveLength(32);
  });

  it('generates distinct secrets on each call', async () => {
    const [a, b] = await Promise.all([generateCredentialPair(), generateCredentialPair()]);

    expect(a.secret).not.toBe(b.secret);
  });

  it('produces an Argon2id verifier that does not contain the secret', async () => {
    const { secret, verifier } = await generateCredentialPair();

    expect(verifier).toMatch(/^\$argon2id\$/);
    expect(verifier).not.toContain(secret);
  });

  it('the verifier matches the secret that originated it', async () => {
    const { secret, verifier } = await generateCredentialPair();

    const matches = await checkSecret(secret, verifier);

    expect(matches).toBe(true);
  });

  it('the verifier rejects another secret', async () => {
    const { verifier } = await generateCredentialPair();
    const { secret: other } = await generateCredentialPair();

    const matches = await checkSecret(other, verifier);

    expect(matches).toBe(false);
  });

  it('checking against a malformed verifier returns false instead of throwing', async () => {
    const matches = await checkSecret('anything', 'not a hash');

    expect(matches).toBe(false);
  });
});
```

- [ ] **Step 2: Run and confirm it fails**

Run: `docker compose run --rm app pnpm vitest run tests/unit/credentials/verifier.test.ts`
Expected: FAIL — `Failed to resolve import "../../../src/credentials/verifier.js"`

- [ ] **Step 3: Implement the verifier module and the command**

`src/credentials/verifier.ts`:

```ts
import { randomBytes } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';

export type CredentialPair = {
  /** Plaintext: show it once and never persist it (CON-0002). */
  secret: string;
  verifier: string;
};

const SECRET_BYTES = 32;

export async function generateCredentialPair(): Promise<CredentialPair> {
  const secret = randomBytes(SECRET_BYTES).toString('base64url');
  const verifier = await hash(secret);
  return { secret, verifier };
}

export async function checkSecret(secret: string, verifier: string): Promise<boolean> {
  try {
    return await verify(verifier, secret);
  } catch {
    // A malformed verifier is no reason to bring the serving process down; it is
    // just a credential that does not match.
    return false;
  }
}
```

`src/cli/generate-credential.ts`:

```ts
import { generateCredentialPair } from '../credentials/verifier.js';

export async function main(): Promise<void> {
  const { secret, verifier } = await generateCredentialPair();

  process.stdout.write(
    [
      '',
      'Credential pair generated.',
      '',
      'SECRET (shown exactly once; store it now, there is no recovery):',
      `  ${secret}`,
      '',
      'DERIVED VERIFIER (this is what goes into the profiles file):',
      `  ${verifier}`,
      '',
      'There is no secret recovery operation — only replacement.',
      '',
    ].join('\n'),
  );
}
```

Also create `src/cli/main-generate-credential.ts`:

```ts
import { main } from './generate-credential.js';

await main();
```

And the script in `package.json`:

```json
"generate-credential": "node dist/src/cli/main-generate-credential.js"
```

- [ ] **Step 4: Run and confirm it passes**

Run: `docker compose run --rm app pnpm vitest run tests/unit/credentials/verifier.test.ts`
Expected: PASS — 6 tests

- [ ] **Step 5: Write the secret non-persistence test (CS-008)**

The test runs the command and searches the working tree for the secret it printed. The store is not scanned: the command does not receive a store URL, so a scan could not fail. What keeps the secret out of the store is structural — the command and the verifier module may not reach `src/db` — and Step 7 makes that a boundary rule.

`tests/integration/secret-not-persisted.test.ts`:

```ts
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';

const run = promisify(execFile);

async function generateThroughCommand(): Promise<string> {
  const { stdout } = await run(process.execPath, ['dist/src/cli/main-generate-credential.js']);

  const secret = /SECRET[^\n]*\n\s+(\S+)/.exec(stdout)?.[1];
  if (secret === undefined) {
    throw new Error(`no secret in the command output:\n${stdout}`);
  }

  return secret;
}

describe('generated secret is not persisted in the clear (FR-0006, CON-0002)', () => {
  it('does not appear in any file of the working tree', async () => {
    const secret = await generateThroughCommand();

    const { stdout } = await run('sh', [
      '-c',
      `grep -rl --binary-files=without-match -- '${secret}' . --exclude-dir=node_modules --exclude-dir=.git || true`,
    ]);

    expect(stdout.trim()).toBe('');
  });
});
```

- [ ] **Step 6: Run and confirm it passes**

Run: `docker compose run --rm app sh -c "pnpm build && pnpm vitest run tests/integration/secret-not-persisted.test.ts"`
Expected: PASS — 1 test

- [ ] **Step 7: Forbid the credential code from reaching the store**

Add to `forbidden` in `.dependency-cruiser.cjs`:

```js
    {
      name: 'credential-code-no-store',
      comment: 'CON-0002: the credential command and the verifier module never reach the operational store.',
      severity: 'error',
      from: { path: '^src/(cli/generate-credential|credentials/)' },
      to: { path: '^src/db/', reachable: true },
    },
```

Add this case at the end of the `describe` in `tests/integration/boundaries.test.ts`:

```ts
  it('fails the credential code depending on the operational store (CON-0002)', async () => {
    plantViolation(
      join('src', 'credentials'),
      'store',
      "import { createDb } from '../db/postgres/connection.js';\nexport const use = createDb;\n",
    );

    await expect(runBoundaries()).rejects.toMatchObject({ code: expect.any(Number) });
  });
```

Run: `docker compose run --rm app pnpm vitest run tests/integration/boundaries.test.ts`
Expected: PASS — 8 tests

- [ ] **Step 8: Record the credential terms in the glossary**

Through `kanon`, add `draft` rows to `docs/GLOSSARY.md`, Source `FR-0006` for all three: Term `Credential pair`, Name in code `CredentialPair` (`src/credentials/verifier.ts`); Term `Secret`, Name in code `secret` (field of `CredentialPair`); Term `Verifier`, Name in code `verifier` (field of `CredentialPair`). Definitions left for the person.

Expected: kanon reports the three rows added and `FR-0006` resolved.

- [ ] **Step 9: Commit**

```bash
git add src/credentials src/cli package.json .dependency-cruiser.cjs tests/unit/credentials tests/integration/secret-not-persisted.test.ts tests/integration/boundaries.test.ts docs/GLOSSARY.md
git commit -m "feat: credential pair generation from the command line

FR-0006, CON-0002."
```

---

## Task 7: Documented and exercised backup and restore

Covers FR-0007 and the part of CS-009 that is verifiable in this slice. Verifying that the artifact can be rebuilt from the restored store requires the artifact builder and goes to the corresponding Task of Slice 1 — this is declared here and there.

**Files:**
- Create: `docs/operations/backup-restore.md`
- Modify: `Dockerfile` (PostgreSQL 17 client and `git` in the `base` stage)
- Test: `tests/integration/backup-restore.test.ts`

**Interfaces:**
- Consumes: `createEphemeralDb`, `createEphemeralDbWithoutMigrating` from `tests/integration/support/ephemeral-db.js`; `enqueue`, `list` from `src/queue/repository.js`; the compiled entry point `dist/src/main.js`.
- Produces: a how-to page and a test that rehearses its store steps.

- [ ] **Step 1: Write the procedure**

The page is a how-to and only that: steps, the commands they run, and the one command that rehearses them. It claims coverage only for what the test of Step 2 runs — "Back up" step 1 and "Restore" steps 2 and 3, the last one through the same `node dist/src/main.js` command the page gives.

`docs/operations/backup-restore.md`:

```markdown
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
```

- [ ] **Step 2: Write the restore rehearsal test**

Two behaviours, two tests, each restoring its own empty store from the same populated source, so neither depends on the other's order. The second test runs the migrate role through `dist/src/main.js`, as the page documents, rather than calling `runMigrateRole`: it fails if `pgmigrations` did not come back with the dump, because the runner would then try to create `work_items` again.

`tests/integration/backup-restore.test.ts`:

```ts
import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { enqueue, list } from '../../src/queue/repository.js';
import { createEphemeralDb, createEphemeralDbWithoutMigrating, type EphemeralDb } from './support/ephemeral-db.js';

const run = promisify(execFile);

async function backUpAndRestore(source: EphemeralDb, target: EphemeralDb, dump: string): Promise<void> {
  await run('pg_dump', ['--format=custom', '--file', dump, source.url]);
  await run('pg_restore', ['--clean', '--if-exists', '--dbname', target.url, dump]);
}

describe('backup and restore (FR-0007)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'grimoire-backup-'));
  const targets: EphemeralDb[] = [];
  let source: EphemeralDb;

  async function emptyTarget(): Promise<EphemeralDb> {
    const target = await createEphemeralDbWithoutMigrating();
    targets.push(target);
    return target;
  }

  beforeAll(async () => {
    source = await createEphemeralDb();
    await enqueue(source.db, { type: 'sync', project: 'product-a' });
    await enqueue(source.db, { type: 'validate', project: 'product-a', payload: { files: ['a.md'] } });
  });

  afterAll(async () => {
    for (const target of targets) {
      await target.destroy();
    }

    await source.destroy();
    rmSync(dir, { recursive: true, force: true });
  });

  it('brings back the queue items of a populated instance into an empty store', async () => {
    const target = await emptyTarget();

    await backUpAndRestore(source, target, join(dir, 'items.dump'));

    const items = await list(target.db);
    expect(items.map((i) => i.type).sort()).toEqual(['sync', 'validate']);
    expect(items.find((i) => i.type === 'validate')?.payload).toEqual({ files: ['a.md'] });
  });

  it('applies pending migrations over the restored store with the migrate role (FR-0004)', async () => {
    const target = await emptyTarget();
    await backUpAndRestore(source, target, join(dir, 'migrate.dump'));

    const result = await run(process.execPath, ['dist/src/main.js'], {
      env: { ...process.env, GRIMOIRE_ROLES: 'migrate', GRIMOIRE_POSTGRES_URL: target.url },
    });

    expect(result.stdout).toMatch(/migrations applied/i);
  });
});
```

`pg_dump` and `pg_restore` must exist in the image, at the server's major version: the Debian bookworm `postgresql-client` is 15, and `pg_dump` refuses to dump a newer server (17, Task 1). Replace the `base` stage of the `Dockerfile` with:

```dockerfile
FROM node:22-bookworm-slim AS base
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl git \
 && install -d /usr/share/postgresql-common/pgdg \
 && curl -fsSL -o /usr/share/postgresql-common/pgdg/apt.postgresql.org.asc https://www.postgresql.org/media/keys/ACCC4CF8.asc \
 && echo "deb [signed-by=/usr/share/postgresql-common/pgdg/apt.postgresql.org.asc] https://apt.postgresql.org/pub/repos/apt bookworm-pgdg main" > /etc/apt/sources.list.d/pgdg.list \
 && apt-get update \
 && apt-get install -y --no-install-recommends postgresql-client-17 \
 && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /app
```

The client comes from the PostgreSQL project's own repository (PGDG), the only source of `postgresql-client-17` for bookworm. `git` comes in here already because Slice 1 requires it on the critical path.

- [ ] **Step 3: Run and confirm it fails**

Run: `docker compose run --rm app pnpm vitest run tests/integration/backup-restore.test.ts`
Expected: FAIL — `pg_dump: not found` (the image has not been rebuilt yet)

- [ ] **Step 4: Rebuild the image and rehearse the restore as the page documents**

Run: `docker compose build app && docker compose run --rm app sh -c "pnpm build && pnpm vitest run tests/integration/backup-restore.test.ts"`
Expected: PASS — 2 tests. This is the command of the page's "Rehearse the restore" section; report the date and the result in the reply to the person.

- [ ] **Step 5: Run the full verification of the slice**

Run: `docker compose run --rm app pnpm verify`
Expected: PASS — the whole Slice 0 suite

- [ ] **Step 6: Commit**

```bash
git add docs/operations Dockerfile tests/integration/backup-restore.test.ts
git commit -m "feat: backup and restore procedure, rehearsed by a test

FR-0004, FR-0007."
```

---

## Spec coverage in this slice

| Requirement | Where | Criteria covered |
| --- | --- | --- |
| FR-0001 roles by configuration | Task 1 (parser), Task 4 (bootstrap and topologies) | CS-001, CS-002, CS-058 |
| FR-0002 no internal network between roles | Task 4 (runtime), Task 5 (static) | CS-003 |
| FR-0003 durable, serialized queue | Task 3, Task 4 (process crash) | CS-004 |
| FR-0004 single store with migrations | Task 2 | CS-005 |
| FR-0005 equivalent development and CI | Task 1, Task 2 (real store) | CS-006, CS-007 |
| FR-0006 credential generation | Task 6 | CS-008 |
| FR-0007 backup and restore | Task 7 | CS-009 (partial; completed in Slice 1) |
| FR-0008 boundaries checked in CI | Task 5 | CS-010 |

**Canon items this slice writes:** the configuration-surface `CON` (Task 1, extended in Task 4), ADR `0001` on the migration format with `TEMPLATE.md` (Task 2), the queue delivery semantics ADR (Task 3), and `draft` glossary rows for `Role`, `Work item`, `Work item state`, `Credential pair`, `Secret` and `Verifier` (Tasks 1, 3 and 6). All start as `draft` or `proposed`. The "Commands" section of `CONTRIBUTING.md` (Tasks 1 and 2) is a working agreement, not canon. `GET /health` implements the interim of OD-0005, which is already open.

**Declared debt for Slice 1:** CS-009 also requires that "the artifact can be rebuilt from the restored store". The artifact builder does not exist in this slice; the measurements task of Slice 1 extends `tests/integration/backup-restore.test.ts` to close the criterion, and the "Rehearse the restore" section of `docs/operations/backup-restore.md` with it.

**Exit gate:** `docker compose run --rm app pnpm verify` green, plus the three manual runs reported to the person — the clean-state cycle (Task 1, Step 8), the `printenv` inspection of the `query` service (Task 4, Step 12), and the restore rehearsal (Task 7, Step 4).
