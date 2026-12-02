import { sql } from 'kysely';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createDb } from '../../../src/db/postgres/connection.js';
import { WORKER_LOCK_KEY } from '../../../src/queue/exclusion.js';
import { startWorkLoop } from '../../../src/queue/loop.js';
import { enqueue, list } from '../../../src/queue/repository.js';
import type { Handler } from '../../../src/queue/types.js';
import { createEphemeralDb, type EphemeralDb } from '../support/ephemeral-db.js';
import { clearTestEffects, countEffects, createTestEffects, recordEffect } from '../support/test-effects.js';
import { waitFor } from '../support/wait.js';

function missingDatabaseUrl(url: string): string {
  const missing = new URL(url);
  missing.pathname = '/grimoire_missing_database';
  return missing.toString();
}

async function lockHolders(ephemeral: EphemeralDb): Promise<{ pid: number }[]> {
  // pg_locks spans every database of the server; other test files hold the same key in theirs.
  const { rows } = await sql<{ pid: number }>`
    SELECT pid FROM pg_locks
    WHERE locktype = 'advisory' AND objid = ${WORKER_LOCK_KEY} AND granted
      AND database = (SELECT oid FROM pg_database WHERE datname = current_database())
  `.execute(ephemeral.db);
  return rows;
}

describe('work loop', () => {
  let ephemeral: EphemeralDb;

  beforeAll(async () => {
    ephemeral = await createEphemeralDb();
    await createTestEffects(ephemeral.db);
  });

  afterAll(async () => { await ephemeral.destroy(); });

  beforeEach(async () => {
    await ephemeral.db.deleteFrom('work_items').execute();
    await clearTestEffects(ephemeral.db);
  });

  it('processes a pending item and records the effect exactly once', async () => {
    const record: Handler = async ({ item, tx }) => {
      await recordEffect(tx, item.id);
    };

    const loop = startWorkLoop({
      db: ephemeral.db,
      handlers: new Map([['record', record]]),
      intervalMs: 20,
    });

    await enqueue(ephemeral.db, { type: 'record' });
    await waitFor(async () => (await list(ephemeral.db, { states: ['completed'] })).length === 1);
    await loop.stop();

    expect(await countEffects(ephemeral.db)).toBe(1);
  });

  it('rolls back the effect of a failed attempt and keeps the failure reason across retries (FR-0003)', async () => {
    const crash: Handler = async ({ item, tx }) => {
      await recordEffect(tx, item.id);
      throw new Error('crashed after writing');
    };

    const loop = startWorkLoop({
      db: ephemeral.db,
      handlers: new Map([['crash', crash]]),
      intervalMs: 20,
      backoffMs: 50,
    });

    await enqueue(ephemeral.db, { type: 'crash' });
    await waitFor(async () => ((await list(ephemeral.db))[0]?.attempts ?? 0) >= 2);
    await loop.stop();

    const [item] = await list(ephemeral.db);
    expect(await countEffects(ephemeral.db)).toBe(0);
    expect(item?.lastFailureReason).toMatch(/crashed after writing/);
  });

  it('marks an item whose type has no handler as failed, with a specific reason', async () => {
    const loop = startWorkLoop({ db: ephemeral.db, handlers: new Map(), intervalMs: 20, backoffMs: 60_000 });

    await enqueue(ephemeral.db, { type: 'nonexistent' });
    await waitFor(async () => (await list(ephemeral.db, { states: ['failed'] })).length === 1);
    await loop.stop();

    const [item] = await list(ephemeral.db);
    expect(item?.lastFailureReason).toMatch(/nonexistent/);
  });

  it('only one of two instances processes (FR-0003)', async () => {
    const processedBy: string[] = [];
    const handler = (label: string): Handler => async ({ item, tx }) => {
      processedBy.push(label);
      await recordEffect(tx, item.id);
    };

    const first = startWorkLoop({
      db: ephemeral.db,
      handlers: new Map([['record', handler('first')]]),
      intervalMs: 20,
    });

    await waitFor(async () => (await lockHolders(ephemeral)).length === 1);

    const secondDb = createDb(ephemeral.url);
    const second = startWorkLoop({
      db: secondDb,
      handlers: new Map([['record', handler('second')]]),
      intervalMs: 20,
    });

    for (let i = 0; i < 5; i += 1) {
      await enqueue(ephemeral.db, { type: 'record' });
    }

    await waitFor(async () => (await list(ephemeral.db, { states: ['completed'] })).length === 5);
    await first.stop();
    await second.stop();
    await secondDb.destroy();

    expect(new Set(processedBy)).toEqual(new Set(['first']));
  });

  it('recovers when the connection holding the lock is terminated by the server', async () => {
    const loopDb = createDb(ephemeral.url);
    const errors: unknown[] = [];
    const record: Handler = async ({ item, tx }) => {
      await recordEffect(tx, item.id);
    };
    const loop = startWorkLoop({
      db: loopDb,
      handlers: new Map([['record', record]]),
      intervalMs: 20,
      onStoreError: (error) => errors.push(error),
    });
    await waitFor(async () => (await lockHolders(ephemeral)).length === 1);

    const [{ pid }] = (await lockHolders(ephemeral)) as [{ pid: number }];
    await sql`SELECT pg_terminate_backend(${pid})`.execute(ephemeral.db);
    await enqueue(ephemeral.db, { type: 'record' });
    await waitFor(async () => (await list(ephemeral.db, { states: ['completed'] })).length === 1);
    await loop.stop();
    await loopDb.destroy();

    expect(errors.length).toBeGreaterThanOrEqual(1);
  });

  it('logs a store error and keeps polling instead of rejecting', async () => {
    const unreachable = createDb(missingDatabaseUrl(ephemeral.url));
    const errors: unknown[] = [];
    const loop = startWorkLoop({
      db: unreachable,
      handlers: new Map(),
      intervalMs: 20,
      onStoreError: (error) => errors.push(error),
    });

    await waitFor(async () => errors.length >= 2);
    await loop.stop();
    await unreachable.destroy();

    expect(errors.length).toBeGreaterThanOrEqual(2);
  });
});
