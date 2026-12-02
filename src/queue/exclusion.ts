import { sql } from 'kysely';
import type { ExclusiveConnection, QueueDb } from './types.js';

export const WORKER_LOCK_KEY = 4242424242;

export async function withExclusivity<T>(
  db: QueueDb,
  body: (connection: ExclusiveConnection) => Promise<T>,
): Promise<T | 'no-exclusivity'> {
  // The advisory lock is session-scoped: pinning one connection keeps it held.
  return db.connection().execute(async (connection) => {
    const acquired = await sql<{ pg_try_advisory_lock: boolean }>`
      SELECT pg_try_advisory_lock(${WORKER_LOCK_KEY})
    `.execute(connection);
    if (acquired.rows[0]?.pg_try_advisory_lock !== true) {
      return 'no-exclusivity';
    }

    try {
      return await body(connection as ExclusiveConnection);
    } finally {
      // A dead connection fails the unlock; the body's error must still surface.
      await sql`SELECT pg_advisory_unlock(${WORKER_LOCK_KEY})`.execute(connection).catch(() => {});
    }
  });
}
