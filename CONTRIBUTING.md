---
title: How to contribute here
---

# How to contribute

## The cycle

The usual path, not a gate. Skip the step that does not apply.

1. **The rule before the code.** New behaviour starts, preferably, with
   a requirement with an ID in `docs/requirements/`. If the rule does not exist and nobody
   knows what it is, it becomes an `OD-nnnn` in `docs/decisions/open.md` and the work
   goes on without inventing the answer.
2. **A test citing the ID** of the requirement it covers, when there is one.
3. **Minimal implementation.** Whatever shows up without a requirement is probably
   out of scope; if it is not, record the requirement.
4. **A commit citing the affected ID**, when there is one.
5. **The checklist** (`docs/definition-of-done.md`) helps to see whether
   anything was left behind.

## Language

Code and every document in this repository are written in English: the
canon, the research, the specs, the plans, the README, the operating
procedures and the admin panel's visible copy. One exception: the
knowledge-base content is data, in whatever language it has.

## Where the truth lives

The index is in `AGENTS.md`, and the canon artifacts are maintained by the
`kanon` skill. Point to them instead of copying their content.

## When someone gets it wrong for lack of context

A line is probably missing from one of these documents. The fix is to
add it — in the agent contract if it is orientation or index, in the
owning artifact if it is a rule.

## Getting set up

The only dependency required on your machine is Docker. Do not install Node.js,
pnpm or PostgreSQL locally.

1. [Run Grimoire locally](docs/tutorials/first-run.md) once.
2. Read the [architecture](docs/explanation/architecture.md) and
   [how the documentation is organized](docs/explanation/how-the-documentation-is-organized.md).
3. Before pushing, [verify the change](docs/how-to/verify-a-change.md) with the
   same command CI runs.

Every command is in the [commands reference](docs/reference/commands.md).
