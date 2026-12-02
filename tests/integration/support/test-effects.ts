import { sql, type Kysely } from 'kysely';
import type { Database } from '../../../src/db/postgres/types.js';

export async function createTestEffects(db: Kysely<Database>): Promise<void> {
  await sql`CREATE TABLE test_effects (item_id bigint PRIMARY KEY)`.execute(db);
}

export async function clearTestEffects(db: Kysely<Database>): Promise<void> {
  await sql`DELETE FROM test_effects`.execute(db);
}

export async function recordEffect(db: Kysely<Database>, itemId: string): Promise<void> {
  await sql`INSERT INTO test_effects (item_id) VALUES (${itemId})`.execute(db);
}

export async function countEffects(db: Kysely<Database>): Promise<number> {
  const result = await sql<{ total: string }>`SELECT count(*)::text AS total FROM test_effects`.execute(db);
  return Number(result.rows[0]?.total);
}
