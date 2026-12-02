# How to verify a change

This guide runs the checks continuous integration runs, and narrower ones while
you work. It assumes the dependencies are installed
(`docker compose run --rm app pnpm install --frozen-lockfile`).

## Run everything

```bash
docker compose run --rm app pnpm verify
```

`verify` runs, in order, and stops at the first failure: `typecheck`, `lint`,
`boundaries`, `build`, `build:test` and `test`. CI runs this same command
([`.github/workflows/verify.yml`](../../.github/workflows/verify.yml)), after a
fresh `pnpm install --frozen-lockfile`. If `pnpm-lock.yaml` changed since your
last install, install again first, so your dependencies match the ones CI uses.

## Run one test file

```bash
docker compose run --rm app pnpm vitest run tests/unit/config/env.test.ts
```

Integration tests (`tests/integration/`) use the `postgres` container Compose
starts next to `app`. Each suite creates a fresh database, applies the
migrations to it and drops it at the end.

## Check only the boundaries

```bash
docker compose run --rm app pnpm boundaries
```

A violation names the rule it broke, such as `query-no-operational-store`. The
rules and the requirement each one guards are in
[`.dependency-cruiser.cjs`](../../.dependency-cruiser.cjs); why they exist is in
[Architecture](../explanation/architecture.md#boundaries-checked-by-ci).

## Before you push

Go through the [Definition of Done](../definition-of-done.md): it lists what
usually gets left behind, such as a requirement ID in the commit or a document
that changes with the code.
