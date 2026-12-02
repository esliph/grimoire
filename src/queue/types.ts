import type { Kysely, Transaction } from 'kysely';
import type { Database, WorkItemState } from '../db/postgres/types.js';

export type WorkItem = {
  id: string;
  type: string;
  project: string | null;
  state: WorkItemState;
  attempts: number;
  lastFailureReason: string | null;
  payload: Record<string, unknown>;
};

export type HandlerContext = {
  item: WorkItem;
  // Commits with the item's completion. Effects outside it (other connections,
  // storage, git) repeat on reprocessing: handlers must be idempotent.
  tx: Transaction<Database>;
};

export type Handler = (ctx: HandlerContext) => Promise<void>;

export type HandlerRegistry = ReadonlyMap<string, Handler>;

export type QueueDb = Kysely<Database>;

declare const exclusive: unique symbol;

export type ExclusiveConnection = QueueDb & { readonly [exclusive]: true };
