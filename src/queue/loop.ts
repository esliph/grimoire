import { withExclusivity } from './exclusion.js';
import { claim, complete, fail, promoteDueFailed, resetRunning } from './repository.js';
import type { ExclusiveConnection, HandlerRegistry, QueueDb, WorkItem } from './types.js';

export type WorkLoop = { stop(): Promise<void> };

export type WorkLoopOptions = {
  db: QueueDb;
  handlers: HandlerRegistry;
  intervalMs?: number;
  backoffMs?: number;
  onStoreError?: (error: unknown) => void;
};

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

function logStoreError(error: unknown): void {
  console.error('work loop: store error; retrying after the poll interval', error);
}

async function runItem(
  connection: QueueDb,
  handlers: HandlerRegistry,
  item: WorkItem,
  backoffMs: number,
): Promise<void> {
  const handler = handlers.get(item.type);
  if (handler === undefined) {
    await fail(connection, item.id, `no handler registered for type "${item.type}"`, backoffMs);
    return;
  }

  try {
    await connection.transaction().execute(async (tx) => {
      await handler({ item, tx });
      await complete(tx, item.id);
    });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    await fail(connection, item.id, reason, backoffMs);
  }
}

export function startWorkLoop(options: WorkLoopOptions): WorkLoop {
  const intervalMs = options.intervalMs ?? 1_000;
  const backoffMs = options.backoffMs ?? 30_000;
  const onStoreError = options.onStoreError ?? logStoreError;
  let active = true;

  async function drain(connection: ExclusiveConnection): Promise<void> {
    await resetRunning(connection);

    while (active) {
      await promoteDueFailed(connection);

      const item = await claim(connection);
      if (item === null) {
        await sleep(intervalMs);
        continue;
      }

      await runItem(connection, options.handlers, item, backoffMs);
    }
  }

  const running = (async () => {
    while (active) {
      try {
        const outcome = await withExclusivity(options.db, drain);
        if (outcome === 'no-exclusivity' && active) {
          await sleep(intervalMs);
        }
      } catch (error) {
        onStoreError(error);
        await sleep(intervalMs);
      }
    }
  })();

  return {
    async stop() {
      active = false;
      await running;
    },
  };
}
