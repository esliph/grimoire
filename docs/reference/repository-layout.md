# Repository layout

## Code

| Path | Holds |
| --- | --- |
| `src/main.ts` | The process entry point. Reads the configuration, starts the roles and handles `SIGTERM` and `SIGINT`. |
| `src/bootstrap.ts` | Starts the requested roles in order and stops them in reverse. |
| `src/shutdown.ts` | Stops the process once, however many signals arrive. |
| `src/config/` | Parsing of `GRIMOIRE_*` variables and the startup refusals. |
| `src/roles/<role>/` | One directory per role: `admin`, `query`, `worker`, `migrate`. |
| `src/queue/` | The work queue: claim, completion, failure with delay, and the lock that keeps one worker active. |
| `src/db/postgres/` | The connection pool and the Kysely types of the store's tables. |
| `src/credentials/` | Generation and checking of credential pairs, with Argon2. |
| `src/cli/` | Command-line entry points. Today, `generate-credential`. |
| `migrations/` | SQL schema migrations ([store reference](operational-store.md)). |
| `bench/` | The retrieval measurement ([guide](../../bench/README.md)). Disposable, and isolated from `src/` in both directions. |

## Tests

| Path | Holds |
| --- | --- |
| `tests/unit/` | Tests that need no store. |
| `tests/integration/` | Tests against the Compose PostgreSQL: queue, migrations, topologies, boundaries, backup and restore, bench. |
| `tests/integration/support/` | Shared helpers: the ephemeral database, polling, test effects. |
| `tests/fixtures/` | Input files, such as the bench's sample corpus. |

## Build and tooling

| Path | Holds |
| --- | --- |
| `Dockerfile` | Two targets. `dev`: the toolchain, with the checkout mounted at run time. `prod`: the built application with production dependencies. |
| `compose.yaml` | The `postgres` store, the `app` development service and, under the `distributed` profile, one service per role. |
| `.dependency-cruiser.cjs` | The boundary rules ([reference](boundary-rules.md)). |
| `eslint.config.js` | Lint rules, including the ban on `fetch` in `src/roles/`. |
| `tsconfig.json` | Type-checks everything. `tsconfig.build.json` builds only `src/`; `tsconfig.bench.json` builds only `bench/`. |
| `.github/workflows/verify.yml` | Continuous integration. |

## Documentation

| Path | Holds |
| --- | --- |
| `README.md` | What Grimoire is, and the quick start. |
| `CONTRIBUTING.md` | The working agreement for contributors. |
| `AGENTS.md` | Orientation for AI coding agents. |
| `docs/tutorials/`, `docs/how-to/`, `docs/reference/`, `docs/explanation/` | The guides, indexed in [`docs/README.md`](../README.md). |
| `docs/CONSTITUTION.md`, `docs/VISION.md`, `docs/GLOSSARY.md`, `docs/requirements/`, `docs/decisions/` | The canon. |
| `docs/definition-of-done.md` | The checklist for calling a change done. |
| `docs/superpowers/` | Source documents: research, design spec, implementation plans and their reviews. |
