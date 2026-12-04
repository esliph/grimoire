# How to verify a change

This guide runs the checks that continuous integration runs, and narrower ones
while you work. It assumes the dependencies are installed
(`docker compose run --rm app pnpm install --frozen-lockfile`).

## Run every check

```bash
docker compose run --rm app pnpm verify
```

`verify` runs `typecheck`, `lint`, `boundaries`, `build`, `build:test` and
`test`, in that order, and stops at the first failure. CI runs the same command
after a fresh `pnpm install --frozen-lockfile`. If `pnpm-lock.yaml` changed
since your last install, install again first so your dependencies match CI's.

## Run one test file

```bash
docker compose run --rm app pnpm vitest run tests/unit/config/env.test.ts
```

Tests under `tests/integration/` use the `postgres` container that Compose
starts next to `app`. Each suite creates its own database, migrates it and drops
it at the end, so suites do not see each other's data.

## Check only the boundaries

```bash
docker compose run --rm app pnpm boundaries
```

A violation names the rule it broke, such as `query-no-operational-store`. Each
rule is listed in [Boundary rules](../reference/boundary-rules.md).

## Before you push

Go through the [Definition of Done](../definition-of-done.md). It lists what
usually gets left behind, such as a requirement ID in the commit message or a
document that changes with the code.
