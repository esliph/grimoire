# Grimoire documentation

The pages under `tutorials/`, `how-to/`, `reference/` and `explanation/` teach
and explain. The canon states what the system must be. The source documents
record how the project got here. Each kind is described in
[How the documentation is organized](explanation/how-the-documentation-is-organized.md).

## Tutorials

- [Run Grimoire locally](tutorials/first-run.md) — install, build, migrate and
  bring up every role in one process.

## How-to guides

For operators:

- [Run the distributed topology](how-to/run-distributed-topology.md)
- [Back up and restore](how-to/back-up-and-restore.md)
- [Run the retrieval measurement](../bench/README.md) — the Slice 0.5 bench

For contributors:

- [Verify a change](how-to/verify-a-change.md)
- [Add a schema migration](how-to/add-a-migration.md)

## Reference

- [Configuration](reference/configuration.md) — roles, environment variables,
  ports and startup refusals
- [HTTP endpoints](reference/http-endpoints.md)
- [Commands](reference/commands.md) — `pnpm` scripts and the Docker commands
  that run them
- [Repository layout](reference/repository-layout.md)

## Explanation

- [Architecture](explanation/architecture.md) — roles, the queue, the store
  and the boundaries between them
- [Status and roadmap](explanation/status-and-roadmap.md) — what exists, what
  is designed and in what order it arrives
- [How the documentation is organized](explanation/how-the-documentation-is-organized.md)
  — the canon, its IDs and the source documents

## Canon

| Question | Artifact |
| --- | --- |
| What is inviolable? | [`CONSTITUTION.md`](CONSTITUTION.md) |
| What problem does it solve, for whom? | [`VISION.md`](VISION.md) |
| What is this called? | [`GLOSSARY.md`](GLOSSARY.md) |
| What must the system do? | [`requirements/functional.md`](requirements/functional.md) |
| How well, and within which limits? | [`requirements/non-functional.md`](requirements/non-functional.md) |
| What is the rule for this case? | [`requirements/rules.md`](requirements/rules.md) |
| Why was it done this way? | [`decisions/adrs/`](decisions/adrs/) |
| What has not been decided yet? | [`decisions/open.md`](decisions/open.md) |

## Source documents

[`superpowers/`](superpowers/) holds the two research surveys, the design spec,
the implementation plans and their reviews, which the project started from. They are
history, except the plans, which are still being executed.
