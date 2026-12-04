# Boundary rules

`pnpm boundaries` runs dependency-cruiser over `src/` and `bench/` with the
rules in [`.dependency-cruiser.cjs`](../../.dependency-cruiser.cjs). Every rule
is an error, and test files (`*.test.ts`) are excluded. "Reachable" means the
rule also catches an indirect import, through any chain of modules.

| Rule | From | Forbidden target | Reachable | Requirement |
| --- | --- | --- | --- | --- |
| `query-no-operational-store` | `src/roles/query` | `src/db/postgres`, `src/queue`, `src/projects`, `src/sync`, `src/publishing/pointer` | yes | `FR-0001` |
| `query-no-store-driver` | `src/roles/query` | the `pg`, `kysely` and `node-pg-migrate` packages | yes | `CON-0001` |
| `query-no-repository` | `src/roles/query` | `src/git` | yes | `FR-0001` |
| `serving-roles-no-cipher` | `src/roles/query`, `src/roles/admin` | `src/projects/cipher` | yes | `CON-0001` |
| `roles-do-not-import-each-other` | `src/roles/<role>/` | any other `src/roles/<role>/` | no | `FR-0002` |
| `roles-no-http-client` | `src/roles` | the `undici`, `axios`, `node-fetch`, `got`, `superagent` and `ky` packages | yes | `FR-0002` |
| `roles-no-core-network` | `src/roles` | `node:http`, `node:https`, `node:http2`, `node:net` | yes | `FR-0002` |
| `credential-code-no-store` | `src/cli/generate-credential`, `src/credentials/` | `src/db/` | yes | `CON-0002` |
| `production-does-not-import-bench` | `src/` | `bench/` | no | `FR-0043` |
| `bench-does-not-import-production` | `bench/` | `src/` | no | `FR-0043` |
| `no-circular-dependency` | anywhere | any import cycle | — | — |

`src/projects`, `src/sync`, `src/publishing`, `src/git` and `src/projects/cipher`
do not exist yet. Their rules apply as soon as the code arrives.

## Lint rule

ESLint ([`eslint.config.js`](../../eslint.config.js)) forbids the global `fetch`
inside `src/roles/` (`no-restricted-globals`, `FR-0002`).

## Test

`tests/integration/boundaries.test.ts` plants a file that breaks a rule, runs
the check and expects it to fail. It covers the store, driver, role-to-role,
network, `fetch` and credential rules.

## Related

- [About the security boundaries](../explanation/security-boundaries.md): why
  these rules exist.
- [How to verify a change](../how-to/verify-a-change.md#check-only-the-boundaries)
