# Glossary

| Term | Definition | Name in code | Not to be confused with | Source | Status |
| --- | --- | --- | --- | --- | --- |
| Role | One of the four parts a process can take on — admin serving, background processing, read query serving or applying migrations — chosen by configuration at startup, never by a code or build variant. | `Role` (`src/config/roles.ts`; closed set `admin`, `worker`, `query`, `migrate`) | | FR-0001 | draft |
| Work item | A unit of asynchronous processing, recorded durably in the operational store. | `WorkItem` (`src/queue/types.ts`) | | FR-0003 | draft |
| Work item state | Where a work item is in its lifecycle; a failed item returns to pending to be retried. | `WorkItemState` (`src/db/postgres/types.ts`; closed set `pending`, `running`, `completed`, `failed`) | | FR-0003 | draft |
| Credential pair | A high-entropy random secret and its derived verifier, generated together from the command line. | `CredentialPair` (`src/credentials/verifier.ts`) | Profile credential: the consumer identity that holds verifiers | FR-0006 | draft |
| Secret | The plaintext half of a credential pair: shown once, at generation, and never persisted. | `secret` (field of `CredentialPair`) | Verifier | FR-0006 | draft |
| Verifier | The value derived from a secret; it is what is stored and what is distributed. | `verifier` (field of `CredentialPair`) | Secret | FR-0006 | draft |
