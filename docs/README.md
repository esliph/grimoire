# Grimoire documentation

The guides below teach and explain, one kind per page. The canon states what the
system must be. The source documents record how the project got here.
[About how the documentation is organized](explanation/how-the-documentation-is-organized.md)
describes the three groups.

## Tutorials

Start here if you are new to Grimoire. Take them in order.

1. [Run Grimoire locally](tutorials/first-run.md): install, build, migrate and
   start every role in one process.
2. [Follow a work item through the queue](tutorials/follow-a-work-item.md):
   enqueue work, watch it fail and retry, stop and restart the worker.

## How-to guides

For operators:

- [Deploy with your own PostgreSQL](how-to/deploy-with-your-own-postgresql.md)
- [Run the distributed topology locally](how-to/run-distributed-topology.md)
- [Back up and restore](how-to/back-up-and-restore.md)
- [Generate a consumer credential](how-to/generate-a-credential.md)
- [Run the retrieval measurement](../bench/README.md)

For contributors:

- [Verify a change](how-to/verify-a-change.md)
- [Add a schema migration](how-to/add-a-migration.md)

## Reference

- [Configuration](reference/configuration.md): roles, start order, startup
  refusals and store connections
- [HTTP endpoints](reference/http-endpoints.md)
- [Commands](reference/commands.md): Docker commands, `pnpm` scripts and CI
- [The operational store](reference/operational-store.md): tables, work item
  states and worker timing
- [Boundary rules](reference/boundary-rules.md)
- [Repository layout](reference/repository-layout.md)

## Explanation

- [About the architecture](explanation/architecture.md): one artifact, four
  roles, one store
- [About the work queue](explanation/work-queue.md): durability, one worker at a
  time, at-least-once delivery
- [About the security boundaries](explanation/security-boundaries.md): the
  isolated `query` role and secrets that are never stored
- [About the status and the roadmap](explanation/status-and-roadmap.md): what
  exists, and in what order the rest arrives
- [About how the documentation is organized](explanation/how-the-documentation-is-organized.md):
  the canon, its IDs and the source documents

## Canon

| Question | Artifact |
| --- | --- |
| What is inviolable? | [`CONSTITUTION.md`](CONSTITUTION.md) |
| What problem does it solve, and for whom? | [`VISION.md`](VISION.md) |
| What is this called? | [`GLOSSARY.md`](GLOSSARY.md) |
| What must the system do? | [`requirements/functional.md`](requirements/functional.md) |
| How well, and within which limits? | [`requirements/non-functional.md`](requirements/non-functional.md) |
| What is the rule for this case? | [`requirements/rules.md`](requirements/rules.md) |
| Why was it done this way? | [`decisions/adrs/`](decisions/adrs/) |
| What has not been decided yet? | [`decisions/open.md`](decisions/open.md) |
| What shortcut was taken on purpose? | [`decisions/debt/`](decisions/debt/) |

## Source documents

[`superpowers/`](superpowers/) holds the research surveys, the design spec, the
implementation plans and their reviews. They are history, except the plans,
which are still being carried out.
