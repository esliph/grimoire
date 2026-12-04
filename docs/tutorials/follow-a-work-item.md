# Follow a work item through the queue

In this tutorial we put an item in Grimoire's work queue and watch a worker take
it, fail it and try it again. Then we stop the worker and see the item wait in
the store until a worker comes back.

It takes about five minutes. It continues from
[Run Grimoire locally](first-run.md): the dependencies must be installed and the
build must be in `dist/`.

## 1. Start a worker

```bash
docker compose run --rm -e GRIMOIRE_ROLES=migrate,worker app node dist/src/main.js
```

This process takes on two roles. `migrate` applies the schema to the store,
which `docker compose down` emptied at the end of the last tutorial, and prints
`migrations applied`. Then `worker` starts, and the process keeps running. The
worker prints nothing: the queue is empty.

## 2. Add an item

In a second terminal, insert a row into the `work_items` table:

```bash
docker compose exec postgres psql -U grimoire -c "INSERT INTO work_items (type) VALUES ('greeting') RETURNING id, state"
```

psql shows the new item: `id` 1 and state `pending`. This is all it takes to
enqueue work. Grimoire's own code does the same insert.

## 3. See what the worker did

```bash
docker compose exec postgres psql -U grimoire -c "SELECT id, state, attempts, last_failure_reason, available_at - now() AS retry_in FROM work_items"
```

The item is no longer `pending`. Within a second the worker took it and, since
no code handles the type `greeting`, marked it `failed`:

```
 id | state  | attempts |            last_failure_reason            |    retry_in
----+--------+----------+-------------------------------------------+-----------------
  1 | failed |        1 | no handler registered for type "greeting" | 00:00:27.281233
(1 row)
```

Notice `retry_in`: the item can run again 30 seconds after it failed.

## 4. Watch the retry

Wait half a minute and run the same `SELECT` again. `attempts` is now `2`, and
`retry_in` counts down from 30 seconds again. The worker put the item back in
the queue, took it and failed it a second time. It will go on doing so every
30 seconds.

## 5. Stop the worker

Press `Ctrl+C` in the first terminal. The process exits. Wait 30 seconds and
run the `SELECT` once more.

The item is still in the table, still `failed`, and `attempts` has not grown.
`retry_in` is now negative: the item has been due for a while, but no worker is
there to take it. The work waits in the store.

## 6. Bring the worker back

In the first terminal, start the worker again:

```bash
docker compose run --rm -e GRIMOIRE_ROLES=worker app node dist/src/main.js
```

This time we leave out `migrate`: the schema is already in place. Run the
`SELECT` in the second terminal: within a second, `attempts` has grown by one.
The new worker found the item where the old one left it.

## 7. Clean up

Press `Ctrl+C` in the first terminal, then:

```bash
docker compose down
```

## What we did

We enqueued work with a plain insert into the store, watched a worker fail it
and retry it on a fixed delay, and saw it survive the worker's absence. The
queue is a table, and any worker connected to the store picks up where the last
one stopped.

## Next

- [About the work queue](../explanation/work-queue.md): why it lives in the
  store, why only one worker runs at a time, and why an item may run twice.
- [The operational store](../reference/operational-store.md): every column of
  `work_items`.
