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

## Commands

The only dependency required on your machine is Docker. Do not install Node.js,
pnpm or PostgreSQL locally.

| What | Command |
| --- | --- |
| Install dependencies on a fresh checkout | `docker compose run --rm app pnpm install --frozen-lockfile` |
| Add or change a dependency; commit `pnpm-lock.yaml` with `package.json` | `docker compose run --rm app pnpm install` |
| Verify everything (the `verify` script of `package.json`) | `docker compose run --rm app pnpm verify` |
| Apply migrations to the compose store | `docker compose run --rm -e GRIMOIRE_ROLES=migrate app sh -c "pnpm build && node dist/src/main.js"` |
| Tear down and clean | `docker compose down -v` |

Continuous integration runs the first and the third line, from
`.github/workflows/verify.yml`.
