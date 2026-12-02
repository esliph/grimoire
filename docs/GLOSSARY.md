# Glossary

| Term | Definition | Name in code | Not to be confused with | Source | Status |
| --- | --- | --- | --- | --- | --- |
| Role | | `Role` (`src/config/roles.ts`; closed set `admin`, `worker`, `query`, `migrate`) | | FR-0001 | draft |
| Work item | | `WorkItem` (`src/queue/types.ts`) | | FR-0003 | draft |
| Work item state | | `WorkItemState` (`src/db/postgres/types.ts`; closed set `pending`, `running`, `completed`, `failed`) | | FR-0003 | draft |
| Credential pair | | `CredentialPair` (`src/credentials/verifier.ts`) | | FR-0006 | draft |
| Secret | | `secret` (field of `CredentialPair`) | | FR-0006 | draft |
| Verifier | | `verifier` (field of `CredentialPair`) | | FR-0006 | draft |
