# The operational store

The operational store is a PostgreSQL database, reached through
`GRIMOIRE_POSTGRES_URL`. Its schema is created by the SQL files in
`migrations/`, applied by the `migrate` role.

## Tables

### `work_items`

One row per unit of asynchronous work. Created by
`1757376000000_create-work-queue.sql`.

| Column | Type | Null | Default | Holds |
| --- | --- | --- | --- | --- |
| `id` | `bigserial` | no | sequence | Primary key. Items are claimed in `id` order. |
| `type` | `text` | no | — | The kind of work. The worker looks up its handler by this value. |
| `project` | `text` | yes | — | The project the work belongs to. Always null until projects exist. |
| `state` | `work_item_state` | no | `pending` | See [States](#states). |
| `attempts` | `integer` | no | `0` | Number of times the item ran and did not complete. |
| `last_failure_reason` | `text` | yes | — | Message of the last failure. Cleared on completion. |
| `payload` | `jsonb` | no | `{}` | Input for the handler. |
| `created_at` | `timestamptz` | no | `now()` | |
| `updated_at` | `timestamptz` | no | `now()` | Set on every change of state. |
| `started_at` | `timestamptz` | yes | — | Set when the item is claimed. |
| `finished_at` | `timestamptz` | yes | — | Set on completion. |
| `available_at` | `timestamptz` | no | `now()` | Earliest moment the item may run. Pushed forward on failure. |

Constraint `reason_cleared_on_completion`: a `completed` item has no
`last_failure_reason`.

Indexes:

| Index | Columns | Condition |
| --- | --- | --- |
| `work_items_eligible` | `available_at` | `state IN ('pending', 'failed')` |
| `work_items_by_project` | `project`, `state` | — |

### `pgmigrations`

node-pg-migrate's record of applied migrations: `id`, `name`, `run_on`. Grimoire
never writes to it.

## States

`work_item_state` is an enum of four values.

| From | To | When |
| --- | --- | --- |
| — | `pending` | The item is inserted. |
| `pending` | `running` | The active worker claims it: the lowest `id` whose `available_at` has passed. |
| `running` | `completed` | The handler returns. The handler's transaction and the completion commit together. |
| `running` | `failed` | The handler throws, or no handler exists for the type. `attempts` grows by one and `available_at` moves 30 seconds ahead. |
| `failed` | `pending` | The active worker finds `available_at` in the past. |
| `running` | `pending` | A worker takes over the queue and finds the item left running by a worker that stopped. `attempts` grows by one. |

There is no maximum number of attempts.

## Worker timing

| Value | Setting |
| --- | --- |
| Poll interval, when the queue is empty | 1 second |
| Retry interval, for a worker that does not hold the lock | 1 second |
| Delay before a failed item may run again | 30 seconds |
| Advisory lock key | `4242424242`, session-level |

## Related

- [About the work queue](../explanation/work-queue.md)
- [How to add a schema migration](../how-to/add-a-migration.md)
