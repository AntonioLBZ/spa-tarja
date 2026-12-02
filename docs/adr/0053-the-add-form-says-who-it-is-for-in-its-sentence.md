---
status: Accepted
date: 2026-12-02
refines: [ADR-0034, ADR-0052]
tags: [expenses, groups]
specs: [expenses.md, shared-expenses.md]
summary: 'The For tabs go: the first part of the sentence of the add form says who it is for, Just me or a group.'
---

# ADR-0053: The add form says who it is for in its sentence

## Context

The add form starts with For, two tabs, Just me and Shared ([ADR-0034](0034-the-add-form-chooses-who-it-is-for-in-tabs.md)), and a shared expense then says its split in a sentence whose first part, "With Trip", opens the dialog of the groups and friends ([ADR-0052](0052-the-add-form-is-a-view.md)). Two controls say one thing: Shared means nothing until a group is chosen, so choosing it opened the With dialog by itself, and a state of "shared with nobody" had to be drawn, marked and refused. The owner asked to merge For into "With [group]".

## Decision

Confirmed by the owner:

- **The first part of the sentence says who it is for**: "For [me]" while it is personal, "With [Trip]" once it is shared, and under it, for a shared one, the line of who paid and how it is split. The tabs go.
- **One dialog, "Who is it for?"**: first Just me, then the open groups and friends, as the With dialog listed them, with the keys and taps of the other choice dialogs. It replaces the With dialog. Just me gives the personal form; a group gives the shared one in it. Each tail keeps what was typed in it while the form is open.
- **A tap away from the last group**: while it is Just me, the dialog starts on the group or friend used last on the device, else on Just me; otherwise on the one chosen.
- **Nothing is guessed**: a new expense starts on Just me, or shared in the group the "+" brings. The part reads "[Choose who it's with]" only when the group it was shared in goes away while the form is open, and then Add marks it.
- **No sentence with nothing to choose**: a person with no open group or friend sees the plain personal form, with no hint, and so does an edit of an expense of one person. A copy of one shows it, so the copy can be shared, as before.

This refines ADR-0034, whose For tabs go, and ADR-0052, whose sentence now starts with who it is for and opens no dialog by itself.

## Consequences

- One control says what kind of expense it is, with nothing to fix in between: Shared without a group is gone.
- Going from personal to shared is one more tap (the part, then the group), eased by the focus on the group used last: tap the part, then Enter or a tap.
- A person with no group sees nothing of sharing in the form; making a group is on the Groups tab.
- The `tabs` variant of `ChoiceGroup` stays, for the order of the ledger of a group.
- No server, migration, API, outbox or sync change.

## Alternatives considered

- Keeping the tabs over the sentence: two controls for one choice, and a state of shared with no group.
- Swiping between the tabs: a swipe moves between screens in the app ([ADR-0035](0035-a-swipe-moves-between-screens.md)), and a stray one would change what is saved.
