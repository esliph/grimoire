import { createDb } from '../../../src/db/postgres/connection.js';
import { startWorkLoop } from '../../../src/queue/loop.js';
import type { Handler } from '../../../src/queue/types.js';
import { recordEffect } from '../support/test-effects.js';

const db = createDb(process.env.GRIMOIRE_POSTGRES_URL as string);
const noWait = process.env.GRIMOIRE_NO_WAIT === '1';

const slow: Handler = async ({ item, tx }) => {
  await recordEffect(tx, item.id);
  console.log('effect recorded');

  if (!noWait) {
    // Stays inside the transaction, waiting for the test's SIGKILL.
    await new Promise((r) => setTimeout(r, 60_000));
  }
};

const loop = startWorkLoop({ db, handlers: new Map([['slow', slow]]), intervalMs: 20 });

process.on('SIGTERM', () => {
  void loop.stop().then(() => db.destroy()).then(() => process.exit(0));
});
