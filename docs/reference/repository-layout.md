# Repository layout

## Code

| Path | Holds |
| --- | --- |
| `src/main.ts` | The process entry point: reads the configuration, starts the roles, wires shutdown on `SIGTERM` and `SIGINT`. |
| `src/bootstrap.ts` | Starts the requested roles in order and stops them in reverse. |
| `src/shutdown.ts` | Stops the process once, whatever number of signals arrive. |
| `src/config/` | `GRIMOIRE_*` parsing and the startup refusals. |
| `src/roles/<role>/` | One directory per role: `admin`, `query`, `worker`, `migrate`. A role never imports another. |
| `src/queue/` | The durable work queue: claiming, completion, failure with backoff, and the store lock that keeps one worker active. |
| `src/db/postgres/` | The connection pool and the Kysely types of the store's tables. |
| `src/credentials/` | Generation and checking of credential pairs (Argon2). |
| `src/cli/` | Command-line entry points; today, `generate-credential`. |
| `migrations/` | SQL schema migrations, applied by the `migrate` role. |
| `bench/` | The retrieval measurement of Slice 0.5. Disposable: it imports nothing from `src/`, and `src/` imports nothing from it. |

## Tests

| Path | Holds |
| --- | --- |
| `tests/unit/` | Tests with no store. |
| `tests/integration/` | Tests against the Compose PostgreSQL: queue, migrations, topologies, boundaries, backup and restore. |
| `tests/integration/support/` | Shared helpers, such as the ephemeral database and polling. |
| `tests/fixtures/` | Input files, such as the bench's sample corpus. |

## Build and tooling

| Path | Holds |
| --- | --- |
| `Dockerfile` | Two targets: `dev`, a toolchain with your checkout mounted, and `prod`, a self-contained built image. |
| `compose.yaml` | The `postgres` store, the `app` development service and, under the `distributed` profile, one service per role. |
| `.dependency-cruiser.cjs` | The architectural boundary rules `pnpm boundaries` checks. |
| `eslint.config.js` | Lint rules, including the ban on `fetch` inside `src/roles/`. |
| `tsconfig.json` | Type-checks everything; `tsconfig.build.json` builds only `src/`; `tsconfig.bench.json` builds only `bench/`. |
| `.github/workflows/verify.yml` | Continuous integration. |

## Documentation

| Path | Holds |
| --- | --- |
| `README.md` | What Grimoire is and the quick start. |
| `CONTRIBUTING.md` | The working agreement for contributors. |
| `AGENTS.md` | Orientation for AI coding agents working in the repository. |
| `docs/tutorials/`, `docs/how-to/`, `docs/reference/`, `docs/explanation/` | Pages that teach and explain; index in [`docs/README.md`](../README.md). |
| `docs/CONSTITUTION.md`, `VISION.md`, `GLOSSARY.md`, `requirements/`, `decisions/` | The canon. |
| `docs/definition-of-done.md` | A checklist for calling a change done. |
| `docs/superpowers/` | Source documents: research, design spec, implementation plans and reviews. |

See [How the documentation is organized](../explanation/how-the-documentation-is-organized.md)
for what separates the canon from the rest.
