# How to generate a consumer credential

This guide generates the credential pair a consumer of Grimoire will
authenticate with: a secret for the consumer and a verifier for Grimoire.

The read path, which checks these credentials, is not built yet. Today you can
generate a pair, but nothing reads it.

## Generate the pair

From a checkout, after `pnpm build`:

```bash
docker compose run --rm app pnpm generate-credential
```

From the production image:

```bash
docker run --rm grimoire node dist/src/cli/main-generate-credential.js
```

The command prints two values:

```
SECRET (shown exactly once; store it now, there is no recovery):
  <43 characters>

DERIVED VERIFIER (this is what goes into the profiles file):
  $argon2id$v=19$m=19456,t=2,p=1$…
```

## Hand out the two halves

1. Give the **secret** to the consumer through your secret manager. Grimoire
   does not keep it, and it is not printed again.
2. Keep the **verifier** for the consumer's profile. With the read path, it goes
   into the consumer profiles file.

If the secret is lost, generate a new pair and replace the verifier. A secret
cannot be recovered.

## Related

- [About the security boundaries](../explanation/security-boundaries.md#credentials):
  why only the verifier is stored.
