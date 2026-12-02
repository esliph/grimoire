# Grimoire

Grimoire is a self-hostable platform that takes a product's domain
documentation from the git repository where it is written and serves it to the
product's AI agent: versioned, validated, searchable, and traceable to the
revision that produced each answer.

> **Status: early development.** What runs today is the execution foundation —
> one artifact that takes on four roles, an operational store with migrations
> and a durable work queue — and a one-off bench that measures retrieval on a
> real corpus. The read path, which lets an agent search and read the
> documentation, is designed but not built yet. See
> [Status and roadmap](docs/explanation/status-and-roadmap.md).

## Quick start

Your machine needs only git and Docker with Compose v2: Node.js, pnpm and
PostgreSQL run inside containers.

```bash
git clone https://github.com/esliph/grimoire.git
cd grimoire
docker compose run --rm app pnpm install --frozen-lockfile
docker compose run --rm app pnpm build
docker compose run --rm -p 3000:3000 -p 3001:3001 app node dist/src/main.js
```

In another terminal:

```bash
curl http://localhost:3000/health   # {"role":"admin","status":"ok"}
curl http://localhost:3001/health   # {"role":"query","status":"ok"}
```

Stop it with `Ctrl+C`, and remove the containers with `docker compose down -v`.
The [first-run tutorial](docs/tutorials/first-run.md) walks through the same
steps and explains what each one shows.

## Documentation

| You want to… | Start here |
| --- | --- |
| Run Grimoire for the first time | [Tutorial: run Grimoire locally](docs/tutorials/first-run.md) |
| Run the roles as separate processes | [How to run the distributed topology](docs/how-to/run-distributed-topology.md) |
| Back up and restore an instance | [How to back up and restore](docs/how-to/back-up-and-restore.md) |
| Look up a variable, command or endpoint | [Reference](docs/README.md#reference) |
| Understand how it is built | [Architecture](docs/explanation/architecture.md) |
| Know what the system must do, and why | [How the documentation is organized](docs/explanation/how-the-documentation-is-organized.md) |
| Contribute | [`CONTRIBUTING.md`](CONTRIBUTING.md) |

The full map is in [`docs/README.md`](docs/README.md).

## License

The repository has no license yet. Whether the code will be open-sourced is
still to be decided; [`CON-0007`](docs/requirements/non-functional.md) keeps
that decision open.
