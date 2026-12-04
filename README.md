# Grimoire

Grimoire is a self-hostable platform that takes a product's domain
documentation from the git repository where it is written and serves it to the
product's AI agent. Each answer is versioned, validated, searchable and
traceable to the revision that produced it.

> **Status: early development.** What runs today is the execution foundation:
> one artifact that takes on four roles, a PostgreSQL store with migrations, and
> a durable work queue. There is also a bench that measures retrieval on a
> corpus. The read path, which lets an agent search and read the documentation,
> is designed but not built yet, so no agent can use Grimoire yet. See
> [Status and roadmap](docs/explanation/status-and-roadmap.md).

## Quick start

You need git and Docker with Compose v2. Node.js, pnpm and PostgreSQL run
inside containers.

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

Press `Ctrl+C` to stop, then run `docker compose down` to remove the containers.
The [first tutorial](docs/tutorials/first-run.md) takes the same path one step
at a time.

## Documentation

| You want to… | Read |
| --- | --- |
| Try Grimoire for the first time | [Tutorial: run Grimoire locally](docs/tutorials/first-run.md) |
| Deploy it on your own PostgreSQL | [How to deploy with your own PostgreSQL](docs/how-to/deploy-with-your-own-postgresql.md) |
| Look up a variable, command or endpoint | [Reference](docs/README.md#reference) |
| Understand how it is built, and why | [Architecture](docs/explanation/architecture.md) |
| Know what the system must do | [The canon](docs/explanation/how-the-documentation-is-organized.md) |
| Change the code | [`CONTRIBUTING.md`](CONTRIBUTING.md) |

Every page is listed in [`docs/README.md`](docs/README.md).

## License

The repository has no license yet. Whether the code will be published under an
open-source license is undecided; see
[`CON-0007`](docs/requirements/non-functional.md).
