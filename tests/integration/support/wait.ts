import type { Kysely } from 'kysely';
import type { Database, WorkItemState } from '../../../src/db/postgres/types.js';

export async function waitFor(condition: () => Promise<boolean>, timeoutMs = 10_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    if (await condition()) return;
    await new Promise((r) => setTimeout(r, 50));
  }

  throw new Error('condition not met within the deadline');
}

export async function waitForState(db: Kysely<Database>, state: WorkItemState): Promise<void> {
  await waitFor(async () => {
    const item = await db.selectFrom('work_items').select('id').where('state', '=', state).executeTakeFirst();
    return item !== undefined;
  });
}
