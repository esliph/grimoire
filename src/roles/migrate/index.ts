import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runner } from 'node-pg-migrate';

function packageRoot(start: string): string {
  let directory = start;

  while (!existsSync(join(directory, 'package.json'))) {
    const parent = dirname(directory);
    if (parent === directory) {
      throw new Error(`no package.json above ${start}`);
    }

    directory = parent;
  }

  return directory;
}

// Source (src/) and compiled (dist/src/) files sit at different depths; the
// package root holds migrations/ in both.
const MIGRATIONS_DIR = join(packageRoot(dirname(fileURLToPath(import.meta.url))), 'migrations');

export async function runMigrateRole(url: string): Promise<void> {
  await runner({
    databaseUrl: url,
    dir: MIGRATIONS_DIR,
    direction: 'up',
    migrationsTable: 'pgmigrations',
  });

  console.log('migrations applied');
}
