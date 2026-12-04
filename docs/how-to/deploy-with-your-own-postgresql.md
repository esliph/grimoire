# How to deploy Grimoire with your own PostgreSQL

This guide runs Grimoire from its production image against a PostgreSQL that
you operate. Grimoire is tested against PostgreSQL 17. It needs a database it
can create tables in, reachable from the containers.

## 1. Build the image

```bash
docker build --target prod -t grimoire .
```

The `prod` target holds the compiled code, the migrations and the production
dependencies. Its default command is `node dist/src/main.js`.

## 2. Apply the migrations

```bash
docker run --rm \
  -e GRIMOIRE_ROLES=migrate \
  -e GRIMOIRE_POSTGRES_URL="postgres://<user>:<password>@<host>:5432/<database>" \
  grimoire
```

The container prints `migrations applied` and exits with code 0. Run this step
again after every upgrade, before starting the other roles.

If the store runs in another container, start Grimoire's containers on the same
Docker network (`--network <name>`) and use the store container's name as the
host.

## 3. Start the roles

To run everything in one container:

```bash
docker run -d --name grimoire \
  -e GRIMOIRE_ROLES=admin,worker,query \
  -e GRIMOIRE_POSTGRES_URL="postgres://<user>:<password>@<host>:5432/<database>" \
  -p 3000:3000 -p 3001:3001 \
  grimoire
```

To keep the `query` role apart from the store, which is what it is designed
for, run it in its own container, without `GRIMOIRE_POSTGRES_URL`:

```bash
docker run -d --name grimoire-core \
  -e GRIMOIRE_ROLES=admin,worker \
  -e GRIMOIRE_POSTGRES_URL="postgres://<user>:<password>@<host>:5432/<database>" \
  -p 3000:3000 \
  grimoire

docker run -d --name grimoire-query \
  -e GRIMOIRE_ROLES=query \
  -p 3001:3001 \
  grimoire
```

A `query`-only process refuses to start if it finds a store URL, the master key
or any `PG*` variable in its environment. Why:
[About the security boundaries](../explanation/security-boundaries.md).

To run more than one worker, start more containers with `GRIMOIRE_ROLES=worker`.
Only one of them processes the queue at a time; the others take over if it
stops.

## 4. Check

```bash
curl http://localhost:3000/health
curl http://localhost:3001/health
```

Each answers with its own role, such as `{"role":"admin","status":"ok"}`. If a
container exits instead, `docker logs <name>` shows the reason. The messages are
listed in [Configuration](../reference/configuration.md#startup-refusals).

## Related

- [Configuration](../reference/configuration.md): variables, ports and roles.
- [How to back up and restore](back-up-and-restore.md).
