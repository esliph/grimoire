---
title: Definition of Done
---

# Definition of Done

A checklist, not a gate: it helps to see whether anything was left behind.
An item that does not apply to the change is left out. If one was left pending on
purpose, say which and why.

- [ ] The new behaviour has a requirement with an ID.
- [ ] The `active` rules the change touches are cited by some test.
- [ ] The cited IDs exist and are not revoked (`kanon` checks this when writing to the canon).
- [ ] The decision that was not obvious became an ADR; the gap became an `OD-nnnn`.
- [ ] The conscious shortcut became a `TD-nnnn`, preferably with an observable payback trigger.
- [ ] The document that usually changes along with the touched code was checked (table in `AGENTS.md`).
- [ ] The commit message cites the affected ID.

Add your project's steps here (build, lint, deploy) when they
exist.
