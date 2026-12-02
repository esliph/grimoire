---
status: open
origin: 0003
location: [src/artifact/tuning.ts, src/artifact/glossary.ts]
related: [ADR 0003, FR-0009, FR-0010, FR-0011, OD-0004, OD-0016]
---

# TD-0001 — The read path's search tuning has never been measured

## The shortcut

The default search tuning (BM25 weights, stop words, stemmer, synonyms, taxonomy glossary)
ships with the initial values of the Slice 1 plan, and the retrieval measurement of FR-0009
is not run before the read path is built.

## Why it was accepted

The product has no documentation, so no real corpus, no questions from people who serve users
and no judgments exist, and the spec forbids a synthetic corpus (ADR 0003, OD-0016).

## Payment trigger

Missing. The person said the measurement is called when they decide, which is not
observable. An observable event is still owed, for example the first project with real
documentation registered, or a real corpus reaching 100 documents.

## Cost of keeping it

Every search served uses values nobody measured, and the claim that the two mitigations
recover recall is unproven. If the measurement later falls below 85%, the read path
built on that design is reworked.
