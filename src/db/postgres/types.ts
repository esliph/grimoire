import type { Generated, JSONColumnType } from 'kysely';

export type WorkItemState = 'pending' | 'running' | 'completed' | 'failed';

export interface WorkItemsTable {
  // bigserial: the pg driver returns int8 as a string. Do not convert to number.
  id: Generated<string>;
  type: string;
  project: string | null;
  state: Generated<WorkItemState>;
  attempts: Generated<number>;
  last_failure_reason: string | null;
  payload: JSONColumnType<Record<string, unknown>>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
  started_at: Date | null;
  finished_at: Date | null;
  available_at: Generated<Date>;
}

/** node-pg-migrate control table. Read in tests; never written by the code. */
export interface PgMigrationsTable {
  id: Generated<number>;
  name: string;
  run_on: Date;
}

export interface Database {
  work_items: WorkItemsTable;
  pgmigrations: PgMigrationsTable;
}
