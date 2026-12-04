# About the security boundaries

Grimoire will serve documentation to an AI agent. The agent's requests carry
text that a language model chose, and the documents themselves may contain text
that tries to act as an instruction
([`CON-0003`](../requirements/non-functional.md)). This page is about how the
design limits what such text could reach. Two boundaries exist today: the
isolation of the `query` role, and secrets that are never stored.

## The query role holds nothing worth stealing

`query` is the role that will face the agent: the component exposed to content
the model influences. So it has no privilege to escalate: no store credential,
no repository credential and no access to the master key
([`CON-0001`](../requirements/non-functional.md), principle
[`P6`](../CONSTITUTION.md)). In the design, it reads only a self-contained,
published artifact.

The reasoning is about the worst case, not the expected one. Input validation
and careful code lower the chance that a request takes control of the process.
They do not make it zero. If it happens in a process that holds nothing, the
attacker gains a read-only view of documentation that process was already
serving. If it happens in a process that holds the store credential, the
attacker gains the store.

So the isolation is not left to configuration. It is checked twice.

### At startup

A process whose only role is `query` refuses to start if it finds
`GRIMOIRE_POSTGRES_URL`, `GRIMOIRE_MASTER_KEY` or any `PG*` variable. A
credential present by mistake is a startup error, not a tolerated setting:
quietly ignoring it would leave the secret in the memory of the one process
that must not hold it. The `PG*` variables are included because the PostgreSQL
client reads them on its own, so they are a store credential under another
name.

A process that takes on `query` together with another role is a single-host
install and is not checked: its other role needs the store anyway.

### On every change

Because every role ships in the same artifact, nothing in the build stops
`query` from importing the store client. Continuous integration checks instead
([`FR-0008`](../requirements/functional.md),
[`CON-0006`](../requirements/non-functional.md)).

## Boundaries checked on every change

A set of dependency rules fails the build when a forbidden import appears,
directly or through any chain of modules: `query` reaching the store, its
drivers or the git code; a serving role reaching the master key cipher; a role
importing another role; a role using an HTTP client or a network module. The
list is in [Boundary rules](../reference/boundary-rules.md).

Two choices make the rules worth trusting. First, they follow indirect imports,
so a helper module cannot become a back door. Second, a test plants a violation
of each kind and expects the check to fail. A rule whose path pattern stops
matching after a rename would otherwise pass forever, without checking anything.

Some rules name directories that do not exist yet, such as `src/git`. They are
written ahead so that the boundary is in place before the code arrives, rather
than added after something has already crossed it.

## Credentials

A consumer will authenticate with a secret. Grimoire never stores the secret:
`pnpm generate-credential` prints a random 32-byte secret once, together with
its Argon2 hash, called the verifier, and only the verifier is kept
([`CON-0002`](../requirements/non-functional.md), principle
[`P2`](../CONSTITUTION.md)).

The cost is that a lost secret cannot be recovered, only replaced. The gain is
that a copy of the store, a backup or the profiles file gives an attacker
nothing to authenticate with. Argon2 makes guessing a secret from its verifier
slow, and 32 random bytes make guessing it at all hopeless.

The code that checks a secret against a verifier exists. The profiles file and
the endpoint that will use it arrive with the read path.
