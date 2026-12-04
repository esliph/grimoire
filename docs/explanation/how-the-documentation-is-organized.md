# About how the documentation is organized

Grimoire's documentation answers two different questions and keeps the answers
apart: *what must the system be?* and *how do I use and understand it?* A third
group of documents records how the project got here. This page is about the
three groups, and about the IDs that appear everywhere.

## The canon: what the system must be

The canon is a small set of living documents that state what the project holds
to be true. Code, tests and reviews are measured against it.

| Artifact | States |
| --- | --- |
| [`CONSTITUTION.md`](../CONSTITUTION.md) | The principles no plan may break, `P1`–`P6`, each with what verifies it. |
| [`VISION.md`](../VISION.md) | The problem, who has it, and how success is measured. |
| [`GLOSSARY.md`](../GLOSSARY.md) | What each domain term means, and its name in code. |
| [`requirements/functional.md`](../requirements/functional.md) | Observable behaviour, as `FR-nnnn`. |
| [`requirements/non-functional.md`](../requirements/non-functional.md) | Measurable qualities, as `NFR-nnnn`, and limits on the solution, as `CON-nnnn`. |
| [`requirements/rules.md`](../requirements/rules.md) | Business rules that would survive a rewrite of the software, as `BR-nnnn`. |
| [`decisions/adrs/`](../decisions/adrs/) | Choices among alternatives that are costly to reverse, one numbered file each. |
| [`decisions/open.md`](../decisions/open.md) | Questions nobody has answered yet, as `OD-nnnn`. |
| [`decisions/debt/`](../decisions/debt/) | Shortcuts taken on purpose, as `TD-nnnn`, each with what makes paying it due. |

Each fact lives in one artifact, and every other document links to it. A copy
would drift the first time only one of the two changed. That is why the
[configuration reference](../reference/configuration.md) points to `CON-0008`
for the list of variables instead of repeating it.

### IDs

An ID names one item for its whole life. It is never reused or renumbered. A
requirement that stops applying is marked revoked and stays where it is, which
is why `FR-0039` still exists and says why it was revoked.

That stability is what makes the IDs useful. Tests, commits and code comments
cite the IDs they cover, so the trail runs both ways: from a requirement to the
code that meets it, and from a line of code to the rule it exists for. A `grep`
for `FR-0003` finds every test, commit and document that depends on the work
queue.

### Statuses

Each artifact has its own statuses:

| Artifact | Statuses |
| --- | --- |
| Requirement | `draft`, `active`, `revoked` |
| ADR | `proposed`, `accepted`, `implemented`, `rejected`, `deprecated`, `superseded` |
| Open decision | `open`, until it is resolved |
| Technical debt | `open`, `paid`, `wont-fix` |

Anyone can write a new item as `draft`, `proposed` or `open`. Moving it to an
accepted state is a person's decision, never a side effect of other work.

## The guides: how to use and understand it

The pages under [`tutorials/`](../tutorials/), [`how-to/`](../how-to/),
[`reference/`](../reference/) and [`explanation/`](./) teach and explain. They
follow the four kinds of the [Diátaxis](https://diataxis.fr/) framework, one
kind per page:

- a **tutorial** takes a newcomer through something that works, one step at a
  time;
- a **how-to guide** gets a task done for someone who already knows what they
  want;
- a **reference** page lists facts to look up;
- an **explanation** page, like this one, says why.

Keeping the kinds apart keeps each page useful to the reader it is for. Someone
following a tutorial is not helped by a table of every option, and someone
looking up a port is not helped by the history of a decision. Each page links to
the others instead.

A guide may describe a requirement in plain words. When the two disagree, the
canon is right and the guide has a bug.

## The source documents: how it got here

[`docs/superpowers/`](../superpowers/) holds what the project started from: two
research surveys, the design spec for Slices 0 to 1, and the implementation
plans and their reviews. The spec keeps the reasoning behind each requirement:
alternatives, scenarios and success criteria. The requirements themselves moved
to the canon. The surveys and the spec are no longer updated. The plans are still
being carried out.

The spec numbers requirements as `RF-001` and `RNF-001`. In the canon, `RF-001`
is `FR-0001`, except for two suffixed items listed at the top of
[`functional.md`](../requirements/functional.md). The `RNF` items became `NFR`
or `CON`, mapped at the top of
[`non-functional.md`](../requirements/non-functional.md).

## Working agreements

How work is done, from requirement to commit, and which language to write in is
in [`CONTRIBUTING.md`](../../CONTRIBUTING.md), with a checklist in the
[Definition of Done](../definition-of-done.md). AI coding agents get the same
orientation from [`AGENTS.md`](../../AGENTS.md).
