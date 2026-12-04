# Configuration

Grimoire reads its configuration once, at startup, from environment variables
prefixed with `GRIMOIRE_`. It also inspects `PG*` variables, only to refuse them
in a `query`-only process. An empty variable counts as absent.

## Environment variables

The list of variables, with the role that reads each one, whether it is required
and its default, is
[`CON-0008`](../requirements/non-functional.md#con-0008--the-system-is-configured-only-through-grimoire_-prefixed-environment-variables)
in the canon. It is kept only there.

## Roles

`GRIMOIRE_ROLES` takes `all`, or a comma-separated list of roles. Whitespace
around a name is ignored, and a repeated name counts once.

| Role | Lifetime | Needs `GRIMOIRE_POSTGRES_URL` | Listens on | Does today |
| --- | --- | --- | --- | --- |
| `migrate` | Runs once. The process exits when `migrate` is its only role. | yes | — | Applies pending migrations from `migrations/`. |
| `admin` | Until stopped | yes | `GRIMOIRE_ADMIN_PORT`, default `3000` | Serves `GET /health`. |
| `query` | Until stopped | no, and refused when `query` is the only role | `GRIMOIRE_QUERY_PORT`, default `3001` | Serves `GET /health`. |
| `worker` | Until stopped | yes | — | Processes the work queue. |

Both servers listen on `0.0.0.0`.

## Start and stop order

1. `migrate` runs to completion.
2. `admin`, `query` and `worker` start, in that order.

On `SIGTERM` or `SIGINT` the started roles stop in reverse order, then the store
connections close. The process exits with code `0`, or `1` if stopping failed. A
second signal during shutdown does not start a second shutdown.

## Startup refusals

The process exits with an error, before starting any role, when:

| Condition | Message starts with |
| --- | --- |
| `GRIMOIRE_ROLES` is missing or empty | `GRIMOIRE_ROLES was not provided.` |
| It names an unknown role | `GRIMOIRE_ROLES contains the unknown role "<name>".` |
| It names no role, as in `,` | `GRIMOIRE_ROLES named no role.` |
| `admin`, `worker` or `migrate` is requested without `GRIMOIRE_POSTGRES_URL` | `GRIMOIRE_POSTGRES_URL is required for the admin, worker and migrate roles` |
| A `query`-only process has `GRIMOIRE_POSTGRES_URL` | `GRIMOIRE_POSTGRES_URL is present in a process that takes on only the query role.` |
| A `query`-only process has `GRIMOIRE_MASTER_KEY` | `GRIMOIRE_MASTER_KEY is present in a process that takes on only the query role.` |
| A `query`-only process has a non-empty `PG*` variable | `<name> is present in a process that takes on only the query role.` |
| A port variable is not an integer from 1 to 65535 | `<name> must be a valid port number; received "<value>"` |

The `app` service of `compose.yaml` sets `GRIMOIRE_POSTGRES_URL`, so
`docker compose run -e GRIMOIRE_ROLES=query app …` is refused. To run `query`
alone, add `-e GRIMOIRE_POSTGRES_URL=` or use the `distributed` profile.

## Store connections

| Process takes on | Connections |
| --- | --- |
| `admin` or `worker` | One pool of at most 10 connections, shared by both roles. The worker holds one of them for as long as it owns the queue lock. |
| `migrate` | One connection of its own, closed when the migrations finish. |
| `query` only | None. |
