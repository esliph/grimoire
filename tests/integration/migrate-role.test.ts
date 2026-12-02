import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createEphemeralDbWithoutMigrating, type EphemeralDb } from './support/ephemeral-db.js';

const run = promisify(execFile);

describe('migrate role', () => {
  let ephemeral: EphemeralDb;

  beforeAll(async () => {
    ephemeral = await createEphemeralDbWithoutMigrating();
  });

  afterAll(async () => {
    await ephemeral.destroy();
  });

  it('runs and terminates with exit code zero (FR-0001)', async () => {
    const result = await run(process.execPath, ['dist/src/main.js'], {
      env: { ...process.env, GRIMOIRE_ROLES: 'migrate', GRIMOIRE_POSTGRES_URL: ephemeral.url },
    });

    // execFile rejects on a non-zero exit code; getting here is the success.
    expect(result.stdout).toMatch(/migrations applied/i);
  });
});
