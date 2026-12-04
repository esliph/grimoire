# Agent contract

Index and orientation. The claims about the product live in the canon
artifacts; here is only where to find them and how to deal with them.

## Before touching anything

- Where each truth lives is in the index below. If the index and the disk
diverge, the disk wins; report the divergence.
- The canon artifacts are maintained by the `kanon` skill (plugin `kanon@esliph`).
It decides which artifact a fact goes to, writes in the project's shape,
checks what is cheap to check and reports what it found. No finding blocks
an edit, a commit or an implementation.
- How work is done here, including the language agreement: `CONTRIBUTING.md`.
A checklist for calling something done: `docs/definition-of-done.md`.

## Orientation

- **Rule before code, when possible.** What the system must do is in
`docs/requirements/`. Ran into a behaviour with no rule? Record the gap
as an `OD` (or as a `BR`, if the person says what the rule is), cite it in the
reply and go on. What is not done is inventing the missing rule.
- **The person promotes status.** The agent writes `draft`, `proposed` or
`open`; accepting, activating or marking as implemented is a human act.
- **An implemented ADR is superseded, preferably.** The usual way to change
the decision of an `implemented` ADR is a new ADR that supersedes it. If the person
wants to edit the old one anyway, edit it.
- **Document and code stay close.** The table below is a reminder of which
document usually changes along with each part of the code. Updating in the same
commit is the ideal; when it does not make sense, say why in the reply.
- **A conscious shortcut becomes a `TD`.** With an observable payback trigger; with no
trigger, record it anyway and ask what it would be.

### Code and documents that usually change together

| When touching        | Take a look at                        | Why                                                                                                         |
| -------------------- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `src/domain/**`      | `docs/GLOSSARY.md`                    | A canonical schema field or a closed-set value is a domain term, not an implementation detail.              |
| `src/roles/query/**` | `docs/requirements/functional.md`     | A new operation, a new parameter or a change to a query serving response alters what was required.         |
| `src/publishing/**`  | `docs/requirements/rules.md`          | Pointer swap, rollback and retention are rules, not implementation.                                         |
| `src/validation/**`  | `docs/requirements/rules.md`          | What quarantines a document and what lets it through is a rule with an ID, not the implementer's decision.  |
| `src/db/**`, `migrations/**` | `docs/decisions/adrs/`, `docs/reference/operational-store.md` | Data format and operational store migration are decisions that are costly to reverse; the reference lists each table and column. |
| `src/queue/**`       | `docs/reference/operational-store.md`, `docs/explanation/work-queue.md` | Item states, timings and the delivery contract are what an operator and a handler author rely on. |
| `src/config/**`      | `docs/requirements/non-functional.md`, `docs/reference/configuration.md` | A role defined by configuration and a new `GRIMOIRE_` variable are operations requirements; the reference lists the roles and the startup refusals. |
| `src/roles/**`, `src/bootstrap.ts` | `docs/reference/http-endpoints.md`, `docs/reference/configuration.md` | An endpoint, a port or the start order is what an operator looks up.                 |
| `compose.yaml`, `Dockerfile`, `package.json` scripts | `docs/reference/commands.md`, `docs/tutorials/`, `docs/how-to/` | Readers run the guides' commands as written.                                       |
| `.dependency-cruiser.cjs`, `eslint.config.js` | `docs/reference/boundary-rules.md` | The reference lists each boundary rule and the lint ban on `fetch`.                          |

## What to avoid

- A document that narrates the code.
- Documentation outside version control.
- Copying an artifact's content here: point to it.

## Where the truth lives

| Question                                      | Artifact                                               |
| --------------------------------------------- | ------------------------------------------------------ |
| What is inviolable here?                      | `docs/CONSTITUTION.md` (`P`)                           |
| What problem does it solve, for whom?         | `docs/VISION.md`                                       |
| What is this called?                          | `docs/GLOSSARY.md`                                     |
| Why was it done this way?                     | `docs/decisions/adrs/NNNN-title.md`                    |
| What has not been decided yet?                | `docs/decisions/open.md` (`OD`)                        |
| What shortcut was taken on purpose?           | `docs/decisions/debt/TD-NNNN-title.md` (`TD`)          |
| What must the system do?                      | `docs/requirements/functional.md` (`FR`)               |
| How well must it work, and within which limits? | `docs/requirements/non-functional.md` (`NFR`, `CON`) |
| What is the rule for this case?               | `docs/requirements/rules.md` (`BR`)                    |
| How is work done here? When is it done?       | `CONTRIBUTING.md`, `docs/definition-of-done.md`        |
| How do I run, operate or understand it?       | `docs/README.md` → `docs/tutorials/`, `how-to/`, `reference/`, `explanation/` |

The ADR and debt directories are born with the first item, together with a
`TEMPLATE.md`. The last two rows are not canon: the working agreement and the
guides are kept by hand, outside `kanon`. A guide that disagrees with the canon
is wrong; fix the guide.

## Source documents

`docs/superpowers/` holds the inputs this project originated from — the two
research surveys, the design spec, the implementation plans and their reviews. The survey
and the spec are history: nobody maintains them and nothing updates them. The
plans are still to be executed: they cite canon IDs, write decisions to
`docs/decisions/adrs/`, and each task carries the canon step the table above
asks for.

**The requirements have already been migrated.** `docs/requirements/functional.md` and
`non-functional.md` are the source of `FR`, `NFR` and `CON`; the spec keeps the rationale
of each one — the why, the discarded alternatives, the scenarios. Diverged? The
living artifact wins.

Two things still live only in the spec: the **success criteria**
(`CS-###`), which have no ID family in the canon, and the **requirement →
criterion traceability**. When closing a requirement, it is worth checking the criterion there.

Spec IDs: `RF-001` in the spec is `FR-0001` here, with the same number. The exceptions
are in each artifact's header: the suffixed `RF` items in `functional.md`, and the
split of the `RNF` items between `NFR` and `CON` in `non-functional.md`. When searching
for citations in the spec, search for its spelling.
