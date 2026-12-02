import { generateCredentialPair } from '../credentials/verifier.js';

export async function main(): Promise<void> {
  const { secret, verifier } = await generateCredentialPair();

  process.stdout.write(
    [
      '',
      'Credential pair generated.',
      '',
      'SECRET (shown exactly once; store it now, there is no recovery):',
      `  ${secret}`,
      '',
      'DERIVED VERIFIER (this is what goes into the profiles file):',
      `  ${verifier}`,
      '',
      'There is no secret recovery operation — only replacement.',
      '',
    ].join('\n'),
  );
}
