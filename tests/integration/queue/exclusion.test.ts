import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../../../src/db/postgres/connection.js';
import { withExclusivity } from '../../../src/queue/exclusion.js';
import { createEphemeralDb, type EphemeralDb } from '../support/ephemeral-db.js';

describe('background processing mutual exclusion', () => {
  let ephemeral: EphemeralDb;

  beforeAll(async () => { ephemeral = await createEphemeralDb(); });
  afterAll(async () => { await ephemeral.destroy(); });

  it('grants exclusivity to a single caller at a time (FR-0003)', async () => {
    const second = createDb(ephemeral.url);

    let secondResult: unknown;
    const first = await withExclusivity(ephemeral.db, async () => {
      secondResult = await withExclusivity(second, async () => 'entered');
      return 'entered';
    });

    await second.destroy();

    expect(first).toBe('entered');
    expect(secondResult).toBe('no-exclusivity');
  });

  it('releases exclusivity when it finishes, including on error', async () => {
    await expect(
      withExclusivity(ephemeral.db, async () => { throw new Error('failed'); }),
    ).rejects.toThrow('failed');

    expect(await withExclusivity(ephemeral.db, async () => 'entered')).toBe('entered');
  });
});
