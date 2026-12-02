import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.js';
import { startProcess } from '../../src/bootstrap.js';
import { enqueue, list } from '../../src/queue/repository.js';
import { createEphemeralDb, type EphemeralDb } from './support/ephemeral-db.js';

describe('role topologies', () => {
  let ephemeral: EphemeralDb;

  beforeAll(async () => { ephemeral = await createEphemeralDb(); });
  afterAll(async () => { await ephemeral.destroy(); });

  it('single instance brings up every long-running role in the same process (FR-0001, OD-0005)', async () => {
    const proc = await startProcess(
      loadConfig({
        GRIMOIRE_ROLES: 'admin,worker,query',
        GRIMOIRE_POSTGRES_URL: ephemeral.url,
        GRIMOIRE_ADMIN_PORT: '13000',
        GRIMOIRE_QUERY_PORT: '13001',
      }),
    );

    const admin = await fetch('http://127.0.0.1:13000/health');
    const query = await fetch('http://127.0.0.1:13001/health');

    expect(admin.status).toBe(200);
    expect(query.status).toBe(200);
    expect(await query.json()).toMatchObject({ role: 'query' });

    await proc.stop();
  });

  it('distributed mode: shutting down background processing accumulates work with no error in another role (FR-0002)', async () => {
    const serving = await startProcess(
      loadConfig({
        GRIMOIRE_ROLES: 'admin',
        GRIMOIRE_POSTGRES_URL: ephemeral.url,
        GRIMOIRE_ADMIN_PORT: '13010',
      }),
    );

    await enqueue(ephemeral.db, { type: 'record' });

    const response = await fetch('http://127.0.0.1:13010/health');
    expect(response.status).toBe(200);

    const pending = await list(ephemeral.db, { states: ['pending'] });
    expect(pending.length).toBeGreaterThanOrEqual(1);

    await serving.stop();
    await ephemeral.db.deleteFrom('work_items').execute();
  });

  it('isolated query role starts with no store credential at all (CON-0001)', async () => {
    const proc = await startProcess(
      loadConfig({ GRIMOIRE_ROLES: 'query', GRIMOIRE_QUERY_PORT: '13020' }),
    );

    const response = await fetch('http://127.0.0.1:13020/health');
    expect(response.status).toBe(200);

    await proc.stop();
  });
});
