import { execFile } from 'node:child_process';
import { rmSync, writeFileSync } from 'node:fs';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it } from 'vitest';

const run = promisify(execFile);
const runBoundaries = () => run('pnpm', ['boundaries'], { cwd: process.cwd() });

const planted: string[] = [];

afterEach(() => {
  for (const path of planted.splice(0)) rmSync(path, { force: true });
});

describe('bench isolation (FR-0043)', () => {
  it('passes on the current tree', async () => {
    await expect(runBoundaries()).resolves.toBeDefined();
  });

  it('fails production code importing the bench', async () => {
    const path = 'src/__violation-bench.ts';
    writeFileSync(path, "import { loadCorpus } from '../bench/src/corpus.js';\nexport const use = loadCorpus;\n", 'utf8');
    planted.push(path);

    await expect(runBoundaries()).rejects.toMatchObject({ code: expect.any(Number) });
  });

  it('fails the bench importing production code', async () => {
    const path = 'bench/src/__violation-production.ts';
    writeFileSync(path, "import { createDb } from '../../src/db/postgres/connection.js';\nexport const use = createDb;\n", 'utf8');
    planted.push(path);

    await expect(runBoundaries()).rejects.toMatchObject({ code: expect.any(Number) });
  });
});
