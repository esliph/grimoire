import { randomBytes } from 'node:crypto';
import { hash, verify } from '@node-rs/argon2';

export type CredentialPair = {
  /** Plaintext: show it once and never persist it (CON-0002). */
  secret: string;
  verifier: string;
};

const SECRET_BYTES = 32;

export async function generateCredentialPair(): Promise<CredentialPair> {
  const secret = randomBytes(SECRET_BYTES).toString('base64url');
  const verifier = await hash(secret);
  return { secret, verifier };
}

export async function checkSecret(secret: string, verifier: string): Promise<boolean> {
  try {
    return await verify(verifier, secret);
  } catch {
    // A malformed verifier is no reason to bring the serving process down; it is
    // just a credential that does not match.
    return false;
  }
}
