# Run Grimoire locally

In this tutorial we build Grimoire from a fresh checkout, apply its schema to a
PostgreSQL store and start every role in one process. At the end, the admin and
query roles answer on our machine and a worker is waiting for work.

It takes about ten minutes, most of it spent downloading images and
dependencies. Node.js, pnpm and PostgreSQL are not needed on the machine.

## Before we start

We need:

- Docker with Compose v2: `docker compose version` prints a version;
- git;
- ports 3000 and 3001 free.

## 1. Get the code

```bash
git clone https://github.com/esliph/grimoire.git
cd grimoire
```

## 2. Install the dependencies

```bash
docker compose run --rm app pnpm install --frozen-lockfile
```

The first time, Compose builds the `app` image and starts a `postgres`
container next to it, which takes a few minutes. The command ends with pnpm
listing the packages it added and printing `Done`.

The first line may say `! Corepack is about to download … pnpm`. Every `pnpm`
command in a new container prints it, and we can ignore it.

## 3. Build

```bash
docker compose run --rm app pnpm build
```

pnpm prints the command it runs, `tsc -p tsconfig.build.json`, and nothing
more when the build succeeds. Notice the new `dist/src/` directory
in the checkout: `dist/src/main.js` is the entry point that every role starts
from.

## 4. Apply the schema

```bash
docker compose run --rm -e GRIMOIRE_ROLES=migrate app node dist/src/main.js
```

The process lists the migration it runs, `1757376000000_create-work-queue`,
prints `migrations applied` and exits. Of the four roles, `migrate` is the only
one that runs once and exits.

Let's check what the store recorded:

```bash
docker compose exec postgres psql -U grimoire -c "SELECT name FROM pgmigrations"
```

The output has one row, `1757376000000_create-work-queue`: the migration that
created the work queue table.

## 5. Start every role

```bash
docker compose run --rm -p 3000:3000 -p 3001:3001 app node dist/src/main.js
```

This time the process keeps running. We did not set `GRIMOIRE_ROLES`, so it
takes the value the `app` service sets in `compose.yaml`, `all`. The log
starts with `No migrations to run!` and `migrations applied`: the `migrate`
role runs again and finds nothing new. Then come four JSON lines with
`Server listening at`, two per port, because each server listens on every
address of the container: port 3000 is `admin`, port 3001 is `query`. The
worker prints nothing while the queue is empty.

## 6. Call the roles

In a second terminal:

```bash
curl http://localhost:3000/health
curl http://localhost:3001/health
```

The first answers `{"role":"admin","status":"ok"}` and the second
`{"role":"query","status":"ok"}`. Each request also shows up in the log in the
first terminal.

## 7. Stop

Press `Ctrl+C` in the first terminal. The roles stop in reverse order and the
process exits. Then remove the containers:

```bash
docker compose down
```

The Compose store keeps its data in memory, so the store is now empty. The
installed dependencies and the build stay, ready for the
[next tutorial](follow-a-work-item.md).

## What we did

We ran the same build twice with different configuration: once as `migrate`
alone, once as all four roles. Grimoire is always deployed this way: one build,
and `GRIMOIRE_ROLES` picks the roles when the process starts.

## Next

- [Follow a work item through the queue](follow-a-work-item.md), the next
  tutorial.
- [About the architecture](../explanation/architecture.md): what each role is
  for.
- [Configuration](../reference/configuration.md): each role and when the
  process refuses to start.
