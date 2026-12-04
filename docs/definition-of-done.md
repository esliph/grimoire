---
title: Definition of Done
---

# Definition of Done

A checklist, not a gate: it helps you see whether anything was left behind.
Leave out an item that does not apply to the change. If you left one pending on
purpose, say which and why.

- [ ] `docker compose run --rm app pnpm verify` passes.
- [ ] The new behaviour has a requirement with an ID.
- [ ] The `active` rules the change touches are cited by some test.
- [ ] The cited IDs exist and are not revoked (`kanon` checks this when writing
      to the canon).
- [ ] A decision that was not obvious became an ADR; a gap became an `OD-nnnn`.
- [ ] A conscious shortcut became a `TD-nnnn`, preferably with an observable
      payment trigger.
- [ ] The documents that usually change with the touched code were checked (the
      table in `AGENTS.md`). A command a guide shows was run as written.
- [ ] The commit message cites the affected ID.
