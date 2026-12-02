import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEphemeralDb, type EphemeralDb } from '../support/ephemeral-db.js';
import { withExclusivity } from '../../../src/queue/exclusion.js';
import { claim, enqueue, fail, list, promoteDueFailed, resetRunning } from '../../../src/queue/repository.js';

describe('queue repository', () => {
  let ephemeral: EphemeralDb;

  beforeAll(async () => { ephemeral = await createEphemeralDb(); });
  afterAll(async () => { await ephemeral.destroy(); });
  beforeEach(async () => { await ephemeral.db.deleteFrom('work_items').execute(); });
  afterEach(() => { vi.useRealTimers(); });

  it('exposes type, project, state, attempts and last failure reason (FR-0003)', async () => {
    await enqueue(ephemeral.db, { type: 'sync', project: 'product-a' });

    const [item] = await list(ephemeral.db);

    expect(item).toMatchObject({
      type: 'sync',
      project: 'product-a',
      state: 'pending',
      attempts: 0,
      lastFailureReason: null,
    });
  });

  it('returns the payload as an object', async () => {
    await enqueue(ephemeral.db, { type: 'validate', payload: { files: ['a.md'] } });

    const [item] = await list(ephemeral.db);

    expect(item?.payload).toEqual({ files: ['a.md'] });
  });

  it('filters by state', async () => {
    await enqueue(ephemeral.db, { type: 'a' });
    await ephemeral.db.updateTable('work_items').set({ state: 'completed' }).execute();
    await enqueue(ephemeral.db, { type: 'b' });

    const pending = await list(ephemeral.db, { states: ['pending'] });

    expect(pending.map((i) => i.type)).toEqual(['b']);
  });

  it('resets items left running by a process crash', async () => {
    await enqueue(ephemeral.db, { type: 'a' });
    await ephemeral.db.updateTable('work_items').set({ state: 'running' }).execute();

    const count = await withExclusivity(ephemeral.db, resetRunning);

    expect(count).toBe(1);
    expect((await list(ephemeral.db))[0]).toMatchObject({ state: 'pending', attempts: 1 });
  });

  it('promotes a failed item to pending when the backoff is due', async () => {
    await enqueue(ephemeral.db, { type: 'a' });
    await ephemeral.db
      .updateTable('work_items')
      .set({ state: 'failed', available_at: new Date(Date.now() - 1000) })
      .execute();

    const promoted = await promoteDueFailed(ephemeral.db);

    expect(promoted).toBe(1);
    expect((await list(ephemeral.db))[0]).toMatchObject({ state: 'pending' });
  });

  it('does not promote a failed item whose backoff is not due yet', async () => {
    await enqueue(ephemeral.db, { type: 'a' });
    await ephemeral.db
      .updateTable('work_items')
      .set({ state: 'failed', available_at: new Date(Date.now() + 60_000) })
      .execute();

    const promoted = await promoteDueFailed(ephemeral.db);

    expect(promoted).toBe(0);
  });

  it('keeps the last failure reason when a retried item is claimed again (FR-0003)', async () => {
    await enqueue(ephemeral.db, { type: 'a' });
    await ephemeral.db
      .updateTable('work_items')
      .set({ state: 'failed', last_failure_reason: 'remote unreachable', available_at: new Date(Date.now() - 1000) })
      .execute();
    await promoteDueFailed(ephemeral.db);

    const claimed = await claim(ephemeral.db);

    expect(claimed).toMatchObject({ state: 'running', lastFailureReason: 'remote unreachable' });
  });

  it('schedules the retry on the database clock, whatever the process clock says', async () => {
    const id = await enqueue(ephemeral.db, { type: 'a' });
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 3_600_000);

    await fail(ephemeral.db, id, 'boom', 0);
    vi.useRealTimers();
    await promoteDueFailed(ephemeral.db);
    const claimed = await claim(ephemeral.db);

    expect(claimed?.id).toBe(id);
  });
});
