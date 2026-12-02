import { sql } from 'kysely';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runMigrateRole } from '../../src/roles/migrate/index.js';
import { createEphemeralDb, type EphemeralDb } from './support/ephemeral-db.js';

describe('migrations', () => {
  let ephemeral: EphemeralDb;

  beforeAll(async () => {
    ephemeral = await createEphemeralDb();
  });

  afterAll(async () => {
    await ephemeral.destroy();
  });

  it('creates the queue table from an empty store (FR-0004)', async () => {
    const columns = await sql<{ column_name: string }>`
      SELECT column_name FROM information_schema.columns WHERE table_name = 'work_items'
    `.execute(ephemeral.db);

    expect(columns.rows.map((row) => row.column_name).sort()).toEqual(
      [
        'attempts',
        'available_at',
        'created_at',
        'finished_at',
        'id',
        'last_failure_reason',
        'payload',
        'project',
        'started_at',
        'state',
        'type',
        'updated_at',
      ].sort(),
    );
  });

  it('records which migrations were applied (FR-0004)', async () => {
    const applied = await ephemeral.db
      .selectFrom('pgmigrations')
      .select('name')
      .execute();

    expect(applied.length).toBeGreaterThan(0);
    expect(applied.some((row) => row.name.includes('create-work-queue'))).toBe(true);
  });

  it('is idempotent: applying again over an already migrated store changes nothing (FR-0004)', async () => {
    const before = await ephemeral.db.selectFrom('pgmigrations').select('name').execute();

    await runMigrateRole(ephemeral.url);

    const after = await ephemeral.db.selectFrom('pgmigrations').select('name').execute();
    expect(after.map((r) => r.name).sort()).toEqual(before.map((r) => r.name).sort());
  });
});
