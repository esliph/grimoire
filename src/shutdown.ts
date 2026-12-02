import type { Process } from './bootstrap.js';

export function createShutdown(proc: Process, exit: (code: number) => void): () => Promise<void> {
  let stopping: Promise<void> | null = null;

  return () => {
    stopping ??= proc.stop().then(
      () => exit(0),
      (error: unknown) => {
        console.error('shutdown failed', error);
        exit(1);
      },
    );

    return stopping;
  };
}
