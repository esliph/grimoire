import { sql } from 'kysely';
import type { QueueDb } from './types.js';

export const WORKER_LOCK_KEY = 4242424242;

/**
 * Runs `body` while holding exclusivity, or returns 'no-exclusivity' if another
 * process already holds it. The advisory lock is session-scoped, so the body
 * runs inside `db.connection()`, which pins a single connection for the whole
 * duration — taking the lock from the pool without pinning the connection would
 * release it on any subsequent query that landed on another connection.
 */
export async function withExclusivity<T>(
  db: QueueDb,
  body: (connection: QueueDb) => Promise<T>,
): Promise<T | 'no-exclusivity'> {
  return db.connection().execute(async (connection) => {
    const acquired = await sql<{ pg_try_advisory_lock: boolean }>`
      SELECT pg_try_advisory_lock(${WORKER_LOCK_KEY})
    `.execute(connection);
    if (acquired.rows[0]?.pg_try_advisory_lock !== true) {
      return 'no-exclusivity';
    }

    try {
      return await body(connection);
    } finally {
      await sql`SELECT pg_advisory_unlock(${WORKER_LOCK_KEY})`.execute(connection);
    }
  });
}
