---
status: proposed
date: 2026-12-02
scope: [src/artifact/tuning.ts, src/artifact/glossary.ts]
related: [FR-0009, FR-0010, FR-0011, FR-0043, OD-0001, OD-0004, OD-0016, TD-0001]
revisit-when: a real documentation corpus of at least 100 documents exists and the person decides to run the measurement
---

# 0003 — The read path starts with initial search tuning that has not been measured

## Context and problem

FR-0009 asks for the retrieval measurement on a real corpus of 100 to 300 documents, with
questions written by someone who serves users. FR-0011 made its result a prerequisite of the
read path. The product has no documentation of its own yet, so the corpus, the questions
and the judgments (OD-0001) do not exist, and the Slice 0.5 bench is built but cannot run.

Facts: the spec forbids a synthetic corpus; no known open dataset meets FR-0009 in Portuguese
(BR-TaxQA-R, the closest, has questions written by the publisher with the law open and needs a
cut that makes the search easier); an English dataset does not exercise the Portuguese
linguistic variable. Assumption: documentation will exist later, on a date nobody has stated.

## Decision drivers

Pending: the person has not stated which driver dominated. Known: not measuring on data that
does not represent the product, and not holding the read path while no data can exist.

## Considered options

- (a) Wait for the product's documentation: Slice 1 does not start.
- (b) Run the gate on a real third-party corpus: the result would describe that corpus, with
  the limits recorded in OD-0016.
- (c) Amend FR-0011 so the measurement blocks nothing, and start the read path with initial
  tuning values.

## Decision

Chosen: "(c)", because the person chose it (OD-0016) while the data the gate needs does not
exist. The Slice 1 plan's `DEFAULT_TUNING_PT_BR` is carried as initial values, declared not
measured in the code and in this record. The measurement, when run, is informational: below
85% it opens an open decision, with the numbers, and it does not stop any slice.

## Consequences

- Good: the read path is not held by data that cannot exist yet; no result built on an
  unrepresentative corpus enters the record.
- Neutral: the Slice 0.5 bench stays built and unused until the person calls the measurement.
- Bad: the thesis that stemming, synonyms and the glossary recover recall is untested while
  the read path is built on it; if it fails, the cost of finding out is rework of Slice 1
  code. Recorded as TD-0001, whose payment trigger is still missing.

## Confirmation

Pending: the measurement of FR-0009 on a real corpus, once the person decides to run it.
Until then the confirmation is that `tuning.ts` marks its values as initial and not measured.
