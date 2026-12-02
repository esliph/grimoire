import { sql, type Selectable } from 'kysely';
import type { WorkItemsTable, WorkItemState } from '../db/postgres/types.js';
import type { ExclusiveConnection, QueueDb, WorkItem } from './types.js';

type RawRow = Selectable<Pick<WorkItemsTable, (typeof COLUMNS)[number]>>;

function toItem(row: RawRow): WorkItem {
  return {
    id: row.id,
    type: row.type,
    project: row.project,
    state: row.state,
    attempts: row.attempts,
    lastFailureReason: row.last_failure_reason,
    payload: row.payload,
  };
}

const COLUMNS = ['id', 'type', 'project', 'state', 'attempts', 'last_failure_reason', 'payload'] as const;

export async function enqueue(
  db: QueueDb,
  input: { type: string; project?: string | null; payload?: Record<string, unknown> },
): Promise<string> {
  const inserted = await db
    .insertInto('work_items')
    .values({
      type: input.type,
      project: input.project ?? null,
      payload: JSON.stringify(input.payload ?? {}),
      last_failure_reason: null,
    })
    .returning('id')
    .executeTakeFirstOrThrow();

  return inserted.id;
}

export async function list(
  db: QueueDb,
  filter?: { states?: readonly WorkItemState[] },
): Promise<WorkItem[]> {
  let query = db.selectFrom('work_items').select(COLUMNS).orderBy('id', 'asc');
  if (filter?.states !== undefined && filter.states.length > 0) {
    query = query.where('state', 'in', [...filter.states]);
  }

  const rows = await query.execute();
  return rows.map(toItem);
}

export async function resetRunning(db: ExclusiveConnection): Promise<number> {
  const result = await db
    .updateTable('work_items')
    .set((eb) => ({
      state: 'pending' as const,
      attempts: eb('attempts', '+', 1),
      started_at: null,
      updated_at: sql<Date>`now()`,
    }))
    .where('state', '=', 'running')
    .executeTakeFirst();

  return Number(result.numUpdatedRows);
}

export async function promoteDueFailed(db: QueueDb): Promise<number> {
  const result = await db
    .updateTable('work_items')
    .set({ state: 'pending', updated_at: sql<Date>`now()` })
    .where('state', '=', 'failed')
    .where('available_at', '<=', sql<Date>`now()`)
    .executeTakeFirst();

  return Number(result.numUpdatedRows);
}

export async function claim(db: QueueDb): Promise<WorkItem | null> {
  const rows = await sql<RawRow>`
    UPDATE work_items SET state = 'running', started_at = now(), updated_at = now()
    WHERE id = (
      SELECT id FROM work_items
      WHERE state = 'pending' AND available_at <= now()
      ORDER BY id ASC
      FOR UPDATE SKIP LOCKED
      LIMIT 1
    )
    RETURNING ${sql.join(COLUMNS.map((column) => sql.ref(column)))}
  `.execute(db);

  const row = rows.rows[0];
  return row === undefined ? null : toItem(row);
}

export async function complete(tx: QueueDb, id: string): Promise<void> {
  await tx
    .updateTable('work_items')
    .set({
      state: 'completed',
      finished_at: sql<Date>`now()`,
      updated_at: sql<Date>`now()`,
      last_failure_reason: null,
    })
    .where('id', '=', id)
    .execute();
}

export async function fail(db: QueueDb, id: string, reason: string, backoffMs: number): Promise<void> {
  await db
    .updateTable('work_items')
    .set((eb) => ({
      state: 'failed' as const,
      attempts: eb('attempts', '+', 1),
      last_failure_reason: reason,
      available_at: sql<Date>`now() + ${backoffMs} * interval '1 millisecond'`,
      updated_at: sql<Date>`now()`,
    }))
    .where('id', '=', id)
    .execute();
}
