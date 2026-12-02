# Commands

Docker is the only tool your machine needs. The `pnpm` scripts run inside the
`app` container: prefix each with `docker compose run --rm app`.

## Docker

| Command | What it does |
| --- | --- |
| `docker compose run --rm app pnpm install --frozen-lockfile` | Installs the dependencies from the committed lockfile. Run it on a fresh checkout. |
| `docker compose run --rm app pnpm install` | Installs after adding or changing a dependency; commit `pnpm-lock.yaml` with `package.json`. |
| `docker compose run --rm -e GRIMOIRE_ROLES=migrate app sh -c "pnpm build && node dist/src/main.js"` | Builds and applies migrations to the Compose store. |
| `docker compose run --rm -p 3000:3000 -p 3001:3001 app node dist/src/main.js` | Runs every role in one process, after `pnpm build`. |
| `docker compose --profile distributed up --build migrate admin worker query` | Runs each role in its own container ([guide](../how-to/run-distributed-topology.md)). |
| `docker compose down -v` | Removes the containers and volumes, including the dependencies volume. |

## `pnpm` scripts

Defined in [`package.json`](../../package.json).

| Script | What it does |
| --- | --- |
| `verify` | `typecheck`, `lint`, `boundaries`, `build`, `build:test` and `test`, in that order. CI runs this. |
| `typecheck` | Type-checks `src/`, `bench/`, `tests/` and `vitest.config.ts`, with no output. |
| `lint` | ESLint over the repository. |
| `boundaries` | dependency-cruiser over `src/` and `bench/` with the rules in `.dependency-cruiser.cjs`. |
| `build` | Compiles `src/` to `dist/src/`. The production image runs this. |
| `build:test` | Compiles everything `typecheck` covers to `dist/`. |
| `test` | Runs every `tests/**/*.test.ts` with Vitest. |
| `generate-credential` | Prints a new credential pair: a secret, shown once, and its derived verifier. Needs `build` first. |
| `bench` | Compiles and runs the retrieval measurement ([guide](../../bench/README.md)). |

## Continuous integration

[`.github/workflows/verify.yml`](../../.github/workflows/verify.yml) runs, on
every push and pull request, the `install --frozen-lockfile` line and
`pnpm verify`, then `docker compose down -v`.
