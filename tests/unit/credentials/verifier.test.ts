import { describe, expect, it } from 'vitest';
import { checkSecret, generateCredentialPair } from '../../../src/credentials/verifier.js';

describe('generateCredentialPair', () => {
  it('generates a secret with 32 bytes of entropy', async () => {
    const { secret } = await generateCredentialPair();

    expect(Buffer.from(secret, 'base64url')).toHaveLength(32);
  });

  it('generates distinct secrets on each call', async () => {
    const [a, b] = await Promise.all([generateCredentialPair(), generateCredentialPair()]);

    expect(a.secret).not.toBe(b.secret);
  });

  it('produces an Argon2id verifier that does not contain the secret', async () => {
    const { secret, verifier } = await generateCredentialPair();

    expect(verifier).toMatch(/^\$argon2id\$/);
    expect(verifier).not.toContain(secret);
  });

  it('the verifier matches the secret that originated it', async () => {
    const { secret, verifier } = await generateCredentialPair();

    const matches = await checkSecret(secret, verifier);

    expect(matches).toBe(true);
  });

  it('the verifier rejects another secret', async () => {
    const { verifier } = await generateCredentialPair();
    const { secret: other } = await generateCredentialPair();

    const matches = await checkSecret(other, verifier);

    expect(matches).toBe(false);
  });

  it('checking against a malformed verifier returns false instead of throwing', async () => {
    const matches = await checkSecret('anything', 'not a hash');

    expect(matches).toBe(false);
  });
});
