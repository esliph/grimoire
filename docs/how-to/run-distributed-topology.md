# How to run the distributed topology

This guide runs each role in its own container, from the same production image,
using the `distributed` profile of `compose.yaml`. It assumes you have run
Grimoire once in a single process ([tutorial](../tutorials/first-run.md)).

## Start the roles

```bash
docker compose --profile distributed up --build migrate admin worker query
```

Name the four services. Without the names, Compose also starts `app`, the
development container, which has nothing to run and exits.

Compose builds the `prod` image once and starts:

| Service | `GRIMOIRE_ROLES` | Behaviour |
| --- | --- | --- |
| `migrate` | `migrate` | Applies pending migrations and exits with code 0. |
| `admin` | `admin` | Starts after `migrate` succeeds; serves on port 3000. |
| `worker` | `worker` | Starts after `migrate` succeeds; processes the work queue. |
| `query` | `query` | Starts without a store URL or master key; serves on port 3001. |

## Check that the roles are up

```bash
curl http://localhost:3000/health
curl http://localhost:3001/health
```

Each answers with its own role: `{"role":"admin","status":"ok"}` and
`{"role":"query","status":"ok"}`.

## Stop

Press `Ctrl+C`, then remove the containers:

```bash
docker compose --profile distributed down -v
```

## Variations

- **More than one worker.** Run a second worker
  (`docker compose --profile distributed up --scale worker=2 …`). Only one
  processes the queue at a time; the other waits for the lock
  ([why](../explanation/architecture.md#the-work-queue)).
- **Your own store.** Point `GRIMOIRE_POSTGRES_URL` of `migrate`, `admin` and
  `worker` at it, and leave it out of `query`: a `query`-only process refuses to
  start with it ([Configuration](../reference/configuration.md#startup-refusals)).
- **Other ports.** Set `GRIMOIRE_ADMIN_PORT` or `GRIMOIRE_QUERY_PORT` and change
  the published port in `compose.yaml` to match.
