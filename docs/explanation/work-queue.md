# About the work queue

Most of what Grimoire will do is slow background work: fetching a repository,
validating its documents, building and publishing an artifact. The work queue
is how a role asks for that work and how the work survives a crash. This page is
about the choices behind the queue. The columns, states and timings are in
[The operational store](../reference/operational-store.md).

## A table in the store

A work item is a row in the `work_items` table of the PostgreSQL store
([`FR-0003`](../requirements/functional.md)). To ask for work, a role inserts a
row. A crash loses nothing that was committed.

`FR-0003` asks for a durable queue with no component beyond the store. A
message broker would do the job too, but it would be one more stateful service
to install, back up and watch. Keeping the queue in the store has a second
benefit: a handler's changes to the store, the item's completion and any new
item it enqueues can all commit in one transaction
([ADR 0002](../decisions/adrs/0002-work-queue-delivers-at-least-once.md)).

## One worker at a time

Any number of worker processes may run, but `FR-0003` allows only one to
process work at a time, with the mutual exclusion in the store itself. Before
draining the queue, a worker takes a PostgreSQL advisory lock. The others find
it taken and try again every second.

The lock belongs to a database session, not to a row with an expiry time, so it
cannot outlive the worker that took it. When the active worker dies, its
connection closes, the lock is released, and the next worker to try takes over.
Extra workers add availability, not throughput.

## At least once

A worker can stop halfway through an item. The worker that takes over finds the
item still `running`, puts it back to `pending` and runs it again. An item can
therefore run more than once: the queue delivers at least once, not exactly once
([ADR 0002](../decisions/adrs/0002-work-queue-delivers-at-least-once.md)).

Exactly once would need every effect of a handler to commit in the store, and
some effects cannot: fetching a repository or uploading an artifact happens
outside the database. So a handler receives a transaction that commits together
with the item's completion, and everything it does outside that transaction must
be safe to repeat. Handlers are idempotent by contract, and `FR-0003` asks that
reprocessing an item give the same result as running it once.

The ADR records one cost: a handler that does network I/O inside the
transaction keeps the transaction open for as long as the I/O takes.

## Failures

A handler that throws, or an item whose type has no handler, marks the item
`failed` with the reason. The item can run again 30 seconds later. Nothing caps
the number of attempts: an item that keeps failing is retried every 30 seconds,
its `attempts` counter keeps growing, and it stays in plain view in the queue.
No requirement sets a cap yet. What the canon does ask is that failed work be
counted and its growth signalled
([`NFR-0009`](../requirements/non-functional.md)).

## Try it

[Follow a work item through the queue](../tutorials/follow-a-work-item.md) shows
a failure, a retry and a takeover on a running instance.
