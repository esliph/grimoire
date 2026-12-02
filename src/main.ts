import { loadConfig } from './config/env.js';
import { startProcess } from './bootstrap.js';
import { createShutdown } from './shutdown.js';

const config = loadConfig(process.env);
const proc = await startProcess(config);

const migrateOnly = config.roles.size === 1 && config.roles.has('migrate');
if (migrateOnly) {
  await proc.stop();
  process.exit(0);
}

const shutdown = createShutdown(proc, process.exit);

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    void shutdown();
  });
}
