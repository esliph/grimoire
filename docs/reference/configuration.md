# Configuration

Grimoire takes its configuration only from environment variables prefixed with
`GRIMOIRE_`, read once at startup. It also looks at the `PG*` variables, but
only to refuse them in the `query` role.

## Environment variables

The list of variables — which role reads each one, whether it is required and
its default — is [`CON-0008`](../requirements/non-functional.md) in the
canon. It is the only copy, so it is kept there.

## Roles

`GRIMOIRE_ROLES` takes `all` or a comma-separated list of the roles below.
Whitespace around each name is ignored; a repeated name counts once.

| Role | Runs | Needs `GRIMOIRE_POSTGRES_URL` | Listens on | Does today |
| --- | --- | --- | --- | --- |
| `migrate` | Once, then the process exits if it is the only role | yes | — | Applies pending migrations from `migrations/` |
| `admin` | Until stopped | yes | `GRIMOIRE_ADMIN_PORT`, default `3000` | Serves `GET /health` |
| `query` | Until stopped | no, and refused if it is the only role | `GRIMOIRE_QUERY_PORT`, default `3001` | Serves `GET /health` |
| `worker` | Until stopped | yes | — | Processes the work queue |

With several roles in one process, `migrate` runs first, then `admin`, `query`
and `worker` start in that order. On `SIGTERM` or `SIGINT` they stop in reverse
order and the process exits with `0`, or `1` if stopping failed.

Both servers listen on `0.0.0.0`.

## Startup refusals

The process exits with an error before starting any role when:

| Condition | Message starts with |
| --- | --- |
| `GRIMOIRE_ROLES` is missing or empty | `GRIMOIRE_ROLES was not provided.` |
| It names an unknown role | `GRIMOIRE_ROLES contains the unknown role "<name>".` |
| It names no role (for example `,`) | `GRIMOIRE_ROLES named no role.` |
| `admin`, `worker` or `migrate` is requested without `GRIMOIRE_POSTGRES_URL` | `GRIMOIRE_POSTGRES_URL is required for the admin, worker and migrate roles` |
| A `query`-only process has `GRIMOIRE_POSTGRES_URL` | `GRIMOIRE_POSTGRES_URL is present in a process that takes on only the query role.` |
| A `query`-only process has `GRIMOIRE_MASTER_KEY` | `GRIMOIRE_MASTER_KEY is present in a process that takes on only the query role.` |
| A `query`-only process has any non-empty `PG*` variable | `<name> is present in a process that takes on only the query role.` |
| A port variable is not an integer from 1 to 65535 | `<name> must be a valid port number; received "<value>"` |

An empty variable counts as absent.

The `app` service of `compose.yaml` sets `GRIMOIRE_POSTGRES_URL`, so
`docker compose run -e GRIMOIRE_ROLES=query app …` is refused. Run `query`
alone through the `distributed` profile, or add `-e GRIMOIRE_POSTGRES_URL=`.

## Store connection

A process that takes on `admin` or `worker` opens one connection pool of at
most 10 connections. The worker holds one of them for as long as it owns the
queue lock. `migrate` opens its own connection and closes it when done.
