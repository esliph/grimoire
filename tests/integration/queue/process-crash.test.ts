import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { enqueue } from '../../../src/queue/repository.js';
import { createEphemeralDb, type EphemeralDb } from '../support/ephemeral-db.js';
import { clearTestEffects, countEffects, createTestEffects } from '../support/test-effects.js';
import { waitForState } from '../support/wait.js';

const WORKER_PATH = 'dist/tests/integration/queue/slow-worker-support.js';
const EFFECT_RECORDED = 'effect recorded';

function startSlowWorker(url: string, extraEnv: Record<string, string> = {}): ChildProcess {
  return spawn(process.execPath, [WORKER_PATH], {
    env: { ...process.env, GRIMOIRE_POSTGRES_URL: url, ...extraEnv },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
}

function waitForOutput(worker: ChildProcess, text: string): Promise<void> {
  return new Promise((resolve, reject) => {
    worker.stdout?.on('data', (chunk) => {
      if (String(chunk).includes(text)) resolve();
    });
    worker.once('exit', () => reject(new Error(`worker exited before printing "${text}"`)));
  });
}

async function stopWorker(worker: ChildProcess, signal: NodeJS.Signals): Promise<void> {
  const exited = once(worker, 'exit');
  worker.kill(signal);
  await exited;
}

async function crashWhileRunning(ephemeral: EphemeralDb): Promise<void> {
  await enqueue(ephemeral.db, { type: 'slow' });
  const worker = startSlowWorker(ephemeral.url);
  await waitForOutput(worker, EFFECT_RECORDED);
  await stopWorker(worker, 'SIGKILL');
}

describe('process crash survival', () => {
  let ephemeral: EphemeralDb;

  beforeAll(async () => {
    ephemeral = await createEphemeralDb();
    await createTestEffects(ephemeral.db);
  });

  afterAll(async () => { await ephemeral.destroy(); });

  beforeEach(async () => {
    await ephemeral.db.deleteFrom('work_items').execute();
    await clearTestEffects(ephemeral.db);
  });

  it('leaves no effect of an item interrupted by SIGKILL (FR-0003)', async () => {
    await enqueue(ephemeral.db, { type: 'slow' });
    const worker = startSlowWorker(ephemeral.url);
    await waitForOutput(worker, EFFECT_RECORDED);

    await stopWorker(worker, 'SIGKILL');

    expect(await countEffects(ephemeral.db)).toBe(0);
  });

  it('completes an item interrupted by SIGKILL exactly once after a restart (FR-0003)', async () => {
    await crashWhileRunning(ephemeral);

    const restarted = startSlowWorker(ephemeral.url, { GRIMOIRE_NO_WAIT: '1' });
    await waitForState(ephemeral.db, 'completed');
    await stopWorker(restarted, 'SIGTERM');

    expect(await countEffects(ephemeral.db)).toBe(1);
  });
});
