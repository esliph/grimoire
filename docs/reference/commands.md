# Commands

Docker is the only tool needed on the machine. The `pnpm` scripts run inside the
`app` container: prefix each with `docker compose run --rm app`.

## Docker

| Command | What it does |
| --- | --- |
| `docker compose run --rm app pnpm install --frozen-lockfile` | Installs the dependencies from the committed lockfile into the `node_modules` volume. |
| `docker compose run --rm app pnpm install` | Installs after a dependency changed in `package.json`. Commit `pnpm-lock.yaml` with it. |
| `docker compose run --rm -e GRIMOIRE_ROLES=migrate app node dist/src/main.js` | Applies the migrations to the Compose store. Needs `pnpm build` first. |
| `docker compose run --rm -p 3000:3000 -p 3001:3001 app node dist/src/main.js` | Runs every role in one process. Needs `pnpm build` first. |
| `docker compose exec postgres psql -U grimoire` | Opens a SQL shell on the Compose store. |
| `docker compose --profile distributed up --build migrate admin worker query` | Runs each role in its own container ([guide](../how-to/run-distributed-topology.md)). |
| `docker compose down` | Removes the containers. The Compose store keeps its data in memory, so its data goes too. |
| `docker compose down -v` | Also removes the `node_modules` volume. The next command needs `pnpm install` again. |
| `docker build --target prod -t grimoire .` | Builds the production image ([guide](../how-to/deploy-with-your-own-postgresql.md)). |

## `pnpm` scripts

Defined in [`package.json`](../../package.json).

| Script | What it does |
| --- | --- |
| `verify` | Runs `typecheck`, `lint`, `boundaries`, `build`, `build:test` and `test`, in that order, and stops at the first failure. CI runs this. |
| `typecheck` | Type-checks `src/`, `bench/`, `tests/` and `vitest.config.ts` without writing output. |
| `lint` | ESLint over the repository. |
| `boundaries` | dependency-cruiser over `src/` and `bench/` ([rules](boundary-rules.md)). |
| `build` | Compiles `src/` to `dist/src/`. The production image runs this. |
| `build:test` | Compiles everything `typecheck` covers to `dist/`. |
| `test` | Runs every `tests/**/*.test.ts` with Vitest. |
| `generate-credential` | Prints a new credential pair. Needs `build` first ([guide](../how-to/generate-a-credential.md)). |
| `bench` | Compiles and runs the retrieval measurement ([guide](../../bench/README.md)). |

## Continuous integration

[`.github/workflows/verify.yml`](../../.github/workflows/verify.yml) runs on
every push and pull request:

1. `docker compose run --rm app pnpm install --frozen-lockfile`
2. `docker compose run --rm app pnpm verify`
3. `docker compose down -v`, even when a step failed.
