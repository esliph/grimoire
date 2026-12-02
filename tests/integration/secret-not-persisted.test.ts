import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vitest';

const run = promisify(execFile);

async function generateThroughCommand(): Promise<string> {
  const { stdout } = await run(process.execPath, ['dist/src/cli/main-generate-credential.js']);

  const secret = /SECRET[^\n]*\n\s+(\S+)/.exec(stdout)?.[1];
  if (secret === undefined) {
    throw new Error(`no secret in the command output:\n${stdout}`);
  }

  return secret;
}

describe('generated secret is not persisted in the clear (FR-0006, CON-0002)', () => {
  it('does not appear in any file of the working tree', async () => {
    const secret = await generateThroughCommand();

    const { stdout } = await run('sh', [
      '-c',
      `grep -rl --binary-files=without-match --exclude-dir=node_modules --exclude-dir=.git --exclude-dir=.pnpm-store -- '${secret}' . || true`,
    ]);

    expect(stdout.trim()).toBe('');
  });
});
