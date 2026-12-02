import type { Config } from './config/env.js';
import { createDb, closeDb } from './db/postgres/connection.js';
import { startAdmin } from './roles/admin/index.js';
import { runMigrateRole } from './roles/migrate/index.js';
import { startQuery } from './roles/query/index.js';
import type { ActiveRole } from './roles/types.js';
import { startWorker } from './roles/worker/index.js';

export type Process = { stop(): Promise<void> };

export async function startProcess(config: Config): Promise<Process> {
  if (config.roles.has('migrate')) {
    if (config.postgresUrl === null) {
      throw new Error('the migrate role requires GRIMOIRE_POSTGRES_URL');
    }

    await runMigrateRole(config.postgresUrl);
  }

  const needsDb = config.roles.has('admin') || config.roles.has('worker');
  const db = needsDb && config.postgresUrl !== null ? createDb(config.postgresUrl) : null;

  const active: ActiveRole[] = [];

  if (config.roles.has('admin')) {
    active.push(await startAdmin({ port: config.adminPort }));
  }

  if (config.roles.has('query')) {
    active.push(await startQuery({ port: config.queryPort }));
  }

  if (config.roles.has('worker')) {
    if (db === null) throw new Error('the worker role requires GRIMOIRE_POSTGRES_URL');
    active.push(await startWorker({ db }));
  }

  return {
    async stop() {
      for (const role of [...active].reverse()) {
        await role.stop();
      }

      if (db !== null) await closeDb(db);
    },
  };
}
