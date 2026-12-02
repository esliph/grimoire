import { randomUUID } from 'node:crypto';
import pg from 'pg';
import type { Kysely } from 'kysely';
import { createDb } from '../../../src/db/postgres/connection.js';
import { runMigrateRole } from '../../../src/roles/migrate/index.js';
import type { Database } from '../../../src/db/postgres/types.js';

const BASE_URL = process.env.GRIMOIRE_POSTGRES_URL ?? 'postgres://grimoire:grimoire@postgres:5432/grimoire';

export type EphemeralDb = {
  db: Kysely<Database>;
  url: string;
  destroy(): Promise<void>;
};

async function create(migrate: boolean): Promise<EphemeralDb> {
  const name = `grimoire_test_${randomUUID().replaceAll('-', '')}`;

  const admin = new pg.Client({ connectionString: BASE_URL });
  await admin.connect();
  // Identifier generated from a UUID; no interpolation of external input.
  await admin.query(`CREATE DATABASE "${name}"`);
  await admin.end();

  const url = new URL(BASE_URL);
  url.pathname = `/${name}`;
  const urlText = url.toString();

  if (migrate) {
    await runMigrateRole(urlText);
  }

  const db = createDb(urlText);

  return {
    db,
    url: urlText,
    async destroy() {
      await db.destroy();
      const cleanup = new pg.Client({ connectionString: BASE_URL });
      await cleanup.connect();
      await cleanup.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
      await cleanup.end();
    },
  };
}

export const createEphemeralDb = (): Promise<EphemeralDb> => create(true);

export const createEphemeralDbWithoutMigrating = (): Promise<EphemeralDb> => create(false);
