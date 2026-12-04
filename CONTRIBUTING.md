---
title: How to contribute here
---

# How to contribute

## Getting set up

Docker is the only tool your machine needs. Do not install Node.js, pnpm or
PostgreSQL locally: every command runs in a container, the same way in CI.

1. Take the two [tutorials](docs/README.md#tutorials).
2. Read [About the architecture](docs/explanation/architecture.md) and
   [About how the documentation is organized](docs/explanation/how-the-documentation-is-organized.md).
3. Keep the [commands reference](docs/reference/commands.md) at hand.

## The cycle

This is the usual path, not a gate. Skip any step that does not apply.

1. **The rule before the code.** New behaviour starts, preferably, with a
   requirement with an ID in `docs/requirements/`. If the rule does not exist and
   nobody knows what it is, record an `OD-nnnn` in `docs/decisions/open.md` and
   go on without inventing the answer.
2. **A test that cites the ID** of the requirement it covers, when there is one.
3. **The smallest implementation that passes.** Anything that shows up without
   a requirement is probably out of scope. If it is not, record the requirement.
4. **[Verify the change](docs/how-to/verify-a-change.md)** with the command CI
   runs.
5. **A commit that cites the affected ID**, when there is one.
6. **The [Definition of Done](docs/definition-of-done.md)** helps you see whether
   anything was left behind.

## Language

The code and every document in this repository are written in English: the
canon, the research, the specs, the plans, the README, the guides and the admin
panel's visible text. The one exception is knowledge-base content, which is data
and keeps whatever language it was written in.

## Where the truth lives

The index is in [`AGENTS.md`](AGENTS.md). The canon is maintained with the
`kanon` skill. Link to a canon item instead of copying its content.

## When someone gets it wrong for lack of context

A line is probably missing from one of these documents. Add it: to `AGENTS.md`
if it is orientation, or to the artifact that owns it if it is a rule.
