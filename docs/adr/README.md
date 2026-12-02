# Architecture decision records

One topic each, kept up to date. They say what holds today and why; how things behave is in [`../specs/`](../specs/) and the visual rules are in [`DESIGN.md`](../../design-system/DESIGN.md).

- **File**: `NNNN-slug.md`, numbered one after another, headed `# ADR-NNNN: Title`. A comment in the code may cite one as `ADR-NNNN`, and nothing else about the docs.
- **One topic, what holds today**: an ADR holds one topic and says what holds today, not how it came to be. When its decision changes, it is edited to say the new one and its `date` is updated, with no new ADR; a decision dropped entirely is deleted from it. A new topic gets a new ADR.
- **The owner's**: the ADRs are the owner's. A change to one is made only for a reason, and the reason is said.
- **Self-contained**: it can be read alone. Link to another ADR instead of copying it.
- **Short**: Context, Decision and Consequences, under about 600 words, a big topic a little more. Alternatives considered is only for the options the owner turned down that someone could propose again.
- **Front matter** ([the keys and the tags](../README.md)): `status` is `Accepted`; `Rejected`, an option the owner turned down, kept so it isn't proposed again; or `Proposed`. `date` is the day of the last edit. `summary` is the decision in a line.
- **No index**: the front matter is the index. A test checks that every ADR has one, and the `find-docs` skill (`.agents/skills/find-docs`) searches it.

Template:

```markdown
---
status: Proposed
date: YYYY-MM-DD
tags: [tag]
specs: [spec.md]
summary: 'What was decided, in a line.'
---

# ADR-NNNN: Title

## Context

What forces the decision.

## Decision

What was decided.

## Consequences

What follows from it, and what it rules out.

## Alternatives considered

Only the options turned down that someone could propose again, and why not.
```
