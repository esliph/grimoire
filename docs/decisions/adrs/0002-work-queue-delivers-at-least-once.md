---
status: proposed
date: 2026-12-02
scope: [src/queue/]
related: [FR-0003]
revisit-when: pending
---

# 0002 — The work queue delivers each item at least once

## Context and problem

Slice 1 writes its handlers against the queue, so the delivery contract has to
exist before the code that implements it. A crash or a failed attempt leaves an
item to be processed again.

## Decision drivers

Pending: not stated by the plan, and the person has not been asked yet.

## Considered options

- (a) At least once: handlers must be idempotent. `HandlerContext.tx` exists to
  commit the handler's store effect, the item's completion and the next
  `enqueue` atomically.
- (b) Exactly once, with every effect written through `tx`.

## Decision

Chosen: "(a)", the reason beyond the one below is pending.

No handler that fetches a repository or uploads an artifact can meet (b), since
neither joins a database transaction. Effects outside `tx` — other connections,
storage, git — repeat when an item is reprocessed after a crash or a failed
attempt.

## Consequences

- Good: pending.
- Neutral: pending.
- Bad: every handler author owns idempotence; a handler that does network I/O
  inside `tx` keeps a transaction open for its duration (a hypothesis, not
  measured).

## Confirmation

`tests/integration/queue/loop.test.ts` and
`tests/integration/queue/process-crash.test.ts` — result: passing (6 and 2 tests, 2026-12-02).
