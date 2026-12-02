# Run Grimoire locally

In this tutorial you build Grimoire from a fresh checkout, apply its schema to
a PostgreSQL store, and bring up every role in one process. At the end you
will have the admin and query roles answering on your machine and a worker
waiting for work.

It takes about ten minutes, most of it downloading images and dependencies.
You need no Node.js, pnpm or PostgreSQL on your machine.

## Before you start

- Docker with Compose v2 (`docker compose version` prints a version).
- git.
- Ports 3000 and 3001 free.

## 1. Get the code

```bash
git clone https://github.com/esliph/grimoire.git
cd grimoire
```

## 2. Install the dependencies

```bash
docker compose run --rm app pnpm install --frozen-lockfile
```

The first run builds the `app` image and starts a `postgres` container next to
it. When it finishes, pnpm lists the packages it added and prints `Done`. The
dependencies live in a Docker volume, not in your checkout.

Every `pnpm` command may start with `! Corepack is about to download … pnpm`:
the container fetches the pinned pnpm version. You can ignore it.

## 3. Build

```bash
docker compose run --rm app pnpm build
```

The compiled code appears in `dist/src/` in your checkout. `dist/src/main.js` is
the single entry point every role starts from.

## 4. Apply the schema

```bash
docker compose run --rm -e GRIMOIRE_ROLES=migrate app node dist/src/main.js
```

The process lists the migration it runs, `1757376000000_create-work-queue`,
prints `migrations applied` and exits. `migrate` is the one role
that runs and exits; the others stay up.

Check what it recorded:

```bash
docker compose exec postgres psql -U grimoire -c "SELECT name FROM pgmigrations"
```

You see one row, `1757376000000_create-work-queue`: the migration that created
the work queue table.

## 5. Bring up every role

```bash
docker compose run --rm -p 3000:3000 -p 3001:3001 app node dist/src/main.js
```

This time the process does not exit. The `app` service sets
`GRIMOIRE_ROLES=all`, so the process takes on the four roles: it checks the
migrations again (`No migrations to run!`), then starts the admin server on
port 3000, the query server on port 3001 and the worker. The log shows
`Server listening` lines for both ports.

## 6. Talk to the roles

In a second terminal:

```bash
curl http://localhost:3000/health
curl http://localhost:3001/health
```

The first answers `{"role":"admin","status":"ok"}` and the second
`{"role":"query","status":"ok"}`. Each request also appears in the log of the
first terminal.

## 7. Stop and clean up

Press `Ctrl+C` in the first terminal. The process stops its roles in reverse
order and exits. Then remove the containers and volumes:

```bash
docker compose down -v
```

The Compose store keeps its data in memory, so it is gone too. That is a
choice for development only: in a real installation the store is an ordinary
PostgreSQL on disk, which is what makes the work queue survive restarts.

## What you did

You ran the same artifact twice with different configuration: once as
`migrate` alone, once as every role. That is how Grimoire is deployed — one
build, with the roles chosen by `GRIMOIRE_ROLES` when the process starts.

## Next

- [Run the roles as separate processes](../how-to/run-distributed-topology.md)
- [What each role does and why the query role is isolated](../explanation/architecture.md)
- [Every variable and its default](../reference/configuration.md)
