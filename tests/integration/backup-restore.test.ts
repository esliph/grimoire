import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { enqueue, list } from '../../src/queue/repository.js';
import { createEphemeralDb, createEphemeralDbWithoutMigrating, type EphemeralDb } from './support/ephemeral-db.js';

const run = promisify(execFile);

async function backUpAndRestore(source: EphemeralDb, target: EphemeralDb, dump: string): Promise<void> {
  await run('pg_dump', ['--format=custom', '--file', dump, source.url]);
  await run('pg_restore', ['--clean', '--if-exists', '--dbname', target.url, dump]);
}

describe('backup and restore (FR-0007)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'grimoire-backup-'));
  const targets: EphemeralDb[] = [];
  let source: EphemeralDb;

  async function emptyTarget(): Promise<EphemeralDb> {
    const target = await createEphemeralDbWithoutMigrating();
    targets.push(target);
    return target;
  }

  beforeAll(async () => {
    source = await createEphemeralDb();
    await enqueue(source.db, { type: 'sync', project: 'product-a' });
    await enqueue(source.db, { type: 'validate', project: 'product-a', payload: { files: ['a.md'] } });
  });

  afterAll(async () => {
    for (const target of targets) {
      await target.destroy();
    }

    await source.destroy();
    rmSync(dir, { recursive: true, force: true });
  });

  it('brings back the queue items of a populated instance into an empty store', async () => {
    const target = await emptyTarget();

    await backUpAndRestore(source, target, join(dir, 'items.dump'));

    const items = await list(target.db);
    expect(items.map((i) => i.type).sort()).toEqual(['sync', 'validate']);
    expect(items.find((i) => i.type === 'validate')?.payload).toEqual({ files: ['a.md'] });
  });

  it('runs the migrate role over the restored store and reports the migrations applied (FR-0004)', async () => {
    const target = await emptyTarget();
    await backUpAndRestore(source, target, join(dir, 'migrate.dump'));

    const result = await run(process.execPath, ['dist/src/main.js'], {
      env: { ...process.env, GRIMOIRE_ROLES: 'migrate', GRIMOIRE_POSTGRES_URL: target.url },
    });

    expect(result.stdout).toMatch(/migrations applied/i);
  });
});
