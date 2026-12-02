import { execFile } from 'node:child_process';
import { readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { promisify } from 'node:util';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

const run = promisify(execFile);
const runBoundaries = () => run('pnpm', ['boundaries'], { cwd: process.cwd() });
const runLint = (path: string) => run('pnpm', ['exec', 'eslint', path], { cwd: process.cwd() });

const QUERY_ROLE = join('src', 'roles', 'query');

const planted: string[] = [];

function plantViolation(directory: string, name: string, content: string): string {
  const path = join(directory, `__violation-${name}.ts`);
  writeFileSync(path, content, 'utf8');
  planted.push(path);
  return path;
}

function failsWithRule(rule: string) {
  return { code: expect.any(Number), stdout: expect.stringContaining(rule) };
}

beforeAll(() => {
  const leftovers = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((path) =>
    basename(path).startsWith('__violation-'),
  );

  for (const path of leftovers) {
    rmSync(join('src', path), { force: true });
  }
});

afterEach(() => {
  for (const path of planted.splice(0)) {
    rmSync(path, { force: true });
  }
});

describe('architectural boundaries', () => {
  it('passes on the current tree', async () => {
    await expect(runBoundaries()).resolves.toBeDefined();
  });

  it('fails the query role depending on the operational store (FR-0008)', async () => {
    plantViolation(
      QUERY_ROLE,
      'store',
      "import { createDb } from '../../db/postgres/connection.js';\nexport const use = createDb;\n",
    );

    await expect(runBoundaries()).rejects.toMatchObject(failsWithRule('query-no-operational-store'));
  });

  it('fails the query role depending on the PostgreSQL driver (CON-0001)', async () => {
    plantViolation(QUERY_ROLE, 'driver', "import pg from 'pg';\nexport const client = pg.Client;\n");

    await expect(runBoundaries()).rejects.toMatchObject(failsWithRule('query-no-store-driver'));
  });

  it('fails one role importing another (FR-0002)', async () => {
    plantViolation(
      QUERY_ROLE,
      'role',
      "import { startWorker } from '../worker/index.js';\nexport const use = startWorker;\n",
    );

    await expect(runBoundaries()).rejects.toMatchObject(failsWithRule('roles-do-not-import-each-other'));
  });

  it('fails one role using an HTTP client package to talk to another role (FR-0002)', async () => {
    plantViolation(QUERY_ROLE, 'http-client', "import { request } from 'undici';\nexport const call = request;\n");

    await expect(runBoundaries()).rejects.toMatchObject(failsWithRule('roles-no-http-client'));
  });

  it('fails one role using a Node network module (FR-0002)', async () => {
    plantViolation(QUERY_ROLE, 'core-network', "import { request } from 'node:http';\nexport const call = request;\n");

    await expect(runBoundaries()).rejects.toMatchObject(failsWithRule('roles-no-core-network'));
  });

  it('fails one role calling the global fetch (FR-0002)', async () => {
    const path = plantViolation(QUERY_ROLE, 'fetch', "export const call = () => fetch('http://worker:3000/');\n");

    await expect(runLint(path)).rejects.toMatchObject(failsWithRule('no-restricted-globals'));
  });

  it('fails the credential code depending on the operational store (CON-0002)', async () => {
    plantViolation(
      join('src', 'credentials'),
      'store',
      "import { createDb } from '../db/postgres/connection.js';\nexport const use = createDb;\n",
    );

    await expect(runBoundaries()).rejects.toMatchObject(failsWithRule('credential-code-no-store'));
  });

  it('fails the query role reaching the operational store through a shared module (FR-0008)', async () => {
    plantViolation('src', 'bridge', "import { createDb } from './db/postgres/connection.js';\nexport const use = createDb;\n");
    plantViolation(QUERY_ROLE, 'transitive', "import { use } from '../../__violation-bridge.js';\nexport const call = use;\n");

    await expect(runBoundaries()).rejects.toMatchObject(failsWithRule('query-no-operational-store'));
  });
});
