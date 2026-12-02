import { loadConfig } from './config/env.js';
import { startProcess } from './bootstrap.js';

const config = loadConfig(process.env);
const proc = await startProcess(config);

const migrateOnly = config.roles.size === 1 && config.roles.has('migrate');
if (migrateOnly) {
  await proc.stop();
  process.exit(0);
}

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    void proc.stop().then(() => process.exit(0));
  });
}
