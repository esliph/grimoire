import { describe, expect, it, vi } from 'vitest';
import { createShutdown } from '../../src/shutdown.js';

describe('shutdown', () => {
  it('stops the process once however many signals arrive', async () => {
    const stop = vi.fn(async () => {});
    const exit = vi.fn();
    const shutdown = createShutdown({ stop }, exit);

    await Promise.all([shutdown(), shutdown()]);

    expect(stop).toHaveBeenCalledTimes(1);
    expect(exit).toHaveBeenCalledExactlyOnceWith(0);
  });

  it('logs the failure and exits non-zero when the stop rejects', async () => {
    const failure = new Error('stop failed');
    const exit = vi.fn();
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const shutdown = createShutdown({ stop: async () => { throw failure; } }, exit);

    await shutdown();

    expect(log).toHaveBeenCalledWith(expect.any(String), failure);
    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    log.mockRestore();
  });
});
