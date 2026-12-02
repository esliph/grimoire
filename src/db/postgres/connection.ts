import { Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';
import type { Database } from './types.js';

function logConnectionError(error: Error): void {
  console.error('postgres: connection error; the next query on it fails and is retried by its caller', error);
}

export function createDb(url: string): Kysely<Database> {
  const pool = new pg.Pool({ connectionString: url, max: 10 });

  // An 'error' event with no listener ends the process. pg-pool listens only on
  // idle clients, so a checked-out client (the worker pins one for its whole
  // life) needs its own listener.
  pool.on('error', logConnectionError);
  pool.on('connect', (client) => client.on('error', logConnectionError));

  return new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
}

export async function closeDb(db: Kysely<Database>): Promise<void> {
  await db.destroy();
}
