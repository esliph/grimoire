# How the documentation is organized

Grimoire's documentation answers two different questions, and keeps the answers
apart: *what must the system be?* and *how do I use and understand it?* A third
group records how the project got here. This page explains the three, and the
IDs you will see everywhere.

## The canon: what the system must be

The canon is a small set of living documents that state what the project holds
to be true. Code, tests and reviews are measured against it.

| Artifact | States |
| --- | --- |
| [`CONSTITUTION.md`](../CONSTITUTION.md) | The principles that no plan may break, `P1`–`P6`, each with what verifies it. |
| [`VISION.md`](../VISION.md) | The problem, who has it, and how success is measured. |
| [`GLOSSARY.md`](../GLOSSARY.md) | What each domain word means, and its name in code. |
| [`requirements/functional.md`](../requirements/functional.md) | Observable behaviour, as `FR-nnnn`. |
| [`requirements/non-functional.md`](../requirements/non-functional.md) | Measurable qualities (`NFR-nnnn`) and limits on the solution (`CON-nnnn`). |
| [`requirements/rules.md`](../requirements/rules.md) | Business rules that would survive rewriting the software, as `BR-nnnn`. |
| [`decisions/adrs/`](../decisions/adrs/) | Choices among alternatives that are costly to reverse, one numbered file each. |
| [`decisions/open.md`](../decisions/open.md) | Questions nobody has answered yet, as `OD-nnnn`. |

Each fact lives in one artifact, and everything else links to it. That is why
the [configuration reference](../reference/configuration.md) points to
`CON-0008` for the list of variables instead of repeating it.

### IDs

An ID names one item for its whole life. It is never reused or renumbered: a
requirement that stops applying is marked revoked and stays in place, which is
why `FR-0039` exists and says why it was revoked. That stability is what lets a
`grep` for `FR-0003` find every test, commit and document that depends on the
work queue.

Tests, commits and code comments cite the IDs they cover, so the trail runs
both ways: from a requirement to the code that meets it, and from a line of
code to the rule it exists for.

### Statuses

Each artifact has its own statuses. A requirement starts as `draft`, becomes
`active`, and may later be `revoked`. An ADR starts as `proposed`, then becomes
`accepted` and `implemented`, or `rejected`; a later ADR can make it
`superseded`. An open decision stays `open` until it is resolved. Anyone can
write a new item as `draft`, `proposed` or `open`. Moving it to an
accepted state is a person's decision, never a side effect of other work.

## The guides: how to use and understand it

The pages under [`tutorials/`](../tutorials/), [`how-to/`](../how-to/),
[`reference/`](../reference/) and [`explanation/`](./) teach, rather than
state rules. They follow the four kinds of the
[Diátaxis](https://diataxis.fr/) framework, one kind per page:

- a **tutorial** takes a newcomer through something that works;
- a **how-to guide** gets a task done for someone who knows what they want;
- **reference** lists facts to look up;
- an **explanation**, like this page, says why.

A guide may describe a requirement in plain words, but when the two disagree,
the canon is right and the guide has a bug.

## The source documents: how it got here

[`docs/superpowers/`](../superpowers/) holds what the project started from:
the two research surveys, the design spec of Slices 0 to 1, the implementation
plans and their reviews. The spec keeps the reasoning behind each requirement —
alternatives, scenarios, success criteria — but the requirements themselves
moved to the canon. The research and the spec are no longer updated; the plans
are still being carried out.

The spec numbers requirements as `RF-001` and `RNF-001`. In the canon `RF-001`
is `FR-0001`, except two suffixed items listed at the top of
[`functional.md`](../requirements/functional.md) (`RF-011a` is `FR-0043`); the
`RNF` items became `NFR` or `CON`, mapped at the top of
[`non-functional.md`](../requirements/non-functional.md).

## Working agreements

How work is done — the cycle from requirement to commit, and the language rule
— is in [`CONTRIBUTING.md`](../../CONTRIBUTING.md), with a checklist in the
[Definition of Done](../definition-of-done.md). AI coding agents get the same
orientation from [`AGENTS.md`](../../AGENTS.md).
