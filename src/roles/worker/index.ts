import type { Kysely } from 'kysely';
import type { Database } from '../../db/postgres/types.js';
import { startWorkLoop } from '../../queue/loop.js';
import type { HandlerRegistry } from '../../queue/types.js';
import type { ActiveRole } from '../types.js';

export async function startWorker(options: {
  db: Kysely<Database>;
  handlers?: HandlerRegistry;
}): Promise<ActiveRole> {
  const loop = startWorkLoop({
    db: options.db,
    handlers: options.handlers ?? new Map(),
  });

  return {
    name: 'worker',
    async stop() { await loop.stop(); },
  };
}
