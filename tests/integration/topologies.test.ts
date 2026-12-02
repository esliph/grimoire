import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.js';
import { startProcess } from '../../src/bootstrap.js';
import { enqueue, list } from '../../src/queue/repository.js';
import { createEphemeralDb, type EphemeralDb } from './support/ephemeral-db.js';
import { waitFor } from './support/wait.js';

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

    try {
      const admin = await fetch('http://127.0.0.1:13000/health');
      const query = await fetch('http://127.0.0.1:13001/health');

      expect(admin.status).toBe(200);
      expect(query.status).toBe(200);
      expect(await query.json()).toMatchObject({ role: 'query' });
    } finally {
      await proc.stop();
    }
  });

  it('distributed mode: shutting down background processing accumulates work with no error in another role (FR-0002)', async () => {
    const serving = await startProcess(
      loadConfig({
        GRIMOIRE_ROLES: 'admin',
        GRIMOIRE_POSTGRES_URL: ephemeral.url,
        GRIMOIRE_ADMIN_PORT: '13010',
      }),
    );

    try {
      const background = await startProcess(
        loadConfig({ GRIMOIRE_ROLES: 'worker', GRIMOIRE_POSTGRES_URL: ephemeral.url }),
      );

      try {
        await enqueue(ephemeral.db, { type: 'record' });
        await waitFor(async () => (await list(ephemeral.db, { states: ['pending'] })).length === 0);
      } finally {
        await background.stop();
      }

      await enqueue(ephemeral.db, { type: 'record' });
      await new Promise((resolve) => setTimeout(resolve, 1_500));

      const response = await fetch('http://127.0.0.1:13010/health');
      const pending = await list(ephemeral.db, { states: ['pending'] });

      expect(response.status).toBe(200);
      expect(pending).toHaveLength(1);
    } finally {
      await serving.stop();
      await ephemeral.db.deleteFrom('work_items').execute();
    }
  });

  it('isolated query role starts with no store credential at all (CON-0001)', async () => {
    const proc = await startProcess(
      loadConfig({ GRIMOIRE_ROLES: 'query', GRIMOIRE_QUERY_PORT: '13020' }),
    );

    try {
      const response = await fetch('http://127.0.0.1:13020/health');

      expect(response.status).toBe(200);
    } finally {
      await proc.stop();
    }
  });
});
