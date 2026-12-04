# How to run the distributed topology locally

This guide starts each role in its own container, from the production image,
using the `distributed` profile of `compose.yaml`. Use it to try the topology
of a larger installation on one machine. To deploy on your own store, see
[How to deploy with your own PostgreSQL](deploy-with-your-own-postgresql.md).

## Start the roles

```bash
docker compose --profile distributed up --build migrate admin worker query
```

Name the four services. Without the names, Compose also starts `app`, the
development container, which exits at once.

Compose builds the `prod` image and starts:

| Service | `GRIMOIRE_ROLES` | Behaviour |
| --- | --- | --- |
| `migrate` | `migrate` | Applies pending migrations and exits with code 0. |
| `admin` | `admin` | Starts after `migrate` succeeds. Listens on port 3000. |
| `worker` | `worker` | Starts after `migrate` succeeds. Processes the work queue. |
| `query` | `query` | Starts with no store URL and no master key. Listens on port 3001. |

## Check the roles

```bash
curl http://localhost:3000/health
curl http://localhost:3001/health
```

They answer `{"role":"admin","status":"ok"}` and
`{"role":"query","status":"ok"}`.

## Stop

Press `Ctrl+C`, then remove the containers:

```bash
docker compose --profile distributed down
```

## Variations

- **Two workers.** Add `--scale worker=2` to the `up` command. Only one worker
  processes the queue at a time
  ([why](../explanation/work-queue.md#one-worker-at-a-time)).
- **Other ports.** Set `GRIMOIRE_ADMIN_PORT` or `GRIMOIRE_QUERY_PORT` in the
  service and change its published port in `compose.yaml` to match.
