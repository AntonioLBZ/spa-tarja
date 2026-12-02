---
status: Accepted
date: 2026-12-01
refines: [ADR-0016, ADR-0026, ADR-0034]
tags: [expenses, navigation, design]
specs: [bottom-navigation.md, expenses.md, header.md, shared-expenses.md]
summary: 'The form of an expense is a screen of its own, /add, at every width; its split becomes one sentence of tappable parts.'
---

# ADR-0052: The add form is a view

- Amended: 2026-12-02, by the owner: on a phone the dialogs of the sentence are at least half the screen tall, and Split ends with a check in its title row instead of Done at its foot; the values of the sentence sit on grey, who paid is the name alone, and how it is split no longer says how many are in. For left the tabs for the first part of the sentence ([ADR-0053](0053-the-add-form-says-who-it-is-for-in-its-sentence.md)), whose dialog, "Who is it for?", replaces With, so "Who is it with?" and "While Shared is chosen" below read as history.

## Context

The form that adds, edits and duplicates an expense opens in a sheet ([ADR-0016](0016-forms-for-a-task-open-in-a-sheet.md)): a dialog over the screen, which takes the whole screen of a phone and keeps its button in sight ([ADR-0026](0026-the-add-form-keeps-its-button-in-sight-and-folds-its-options.md)). The owner is not happy with it. It is a grey surface over the page that nothing else opens on comfortably, so the choices of a shared expense are stacked inside it: With, Paid by and the split sit under one Split disclosure ([ADR-0034](0034-the-add-form-chooses-who-it-is-for-in-tabs.md)), as two selects that look alike, and the owner has picked With when they meant Paid by. And a sheet has no address: the back button of a phone closes it only because the dialog listens for it.

## Decision

Confirmed by the owner:

- **A route at every width.** The form is the screen `/add`, with an optional `group` in its address, the id of the group or friend a new expense starts shared in (an unknown or closed one starts it as Just me). Every "+" (the bar, the header action) goes there, and so do Edit and Duplicate, which load the expense into the state that already held it. That state is in memory only: a reload of `/add` shows an empty new expense. The screen has the background of the app, not the grey of a dialog.
- **Leaving goes back.** Close, Cancel, a save and Escape (while no dialog is open over the form) go back to the screen it was opened from, through the history; opened by its address, it goes home. Leaving drops what was typed and ends an edit or a copy, which gives the focus back to its row; every "+" still starts a new, empty form, and a "+" on the form starts it over in place, with no second step back to it.
- **The button stays in sight**, as [ADR-0026](0026-the-add-form-keeps-its-button-in-sight-and-folds-its-options.md) asks. Below 40 rem the form has the whole screen, with no header and no bar: its own title row, stuck to the top, has Close (×) at its start, the title of the screen (its `h1`) and the check that sends it at its end. From 40 rem the header of the app stays, the form sits in the central column like any screen, and Add (or Save, with Cancel for an edit or a copy) is stuck to the foot of the view while the form scrolls under it.
- **The form falls under no section.** No word of the header is current on it, it slides in over any screen and off it on the way back, and a swipe does nothing on it.
- **The split says itself in one sentence.** While Shared is chosen, a sentence below For, the whole width of the form, says who it is with, who paid and how it is split ("With Trip", "Bea paid · equally"), each part a button that opens a dialog of its own, which the form, now a screen, can open without stacking a dialog on a dialog. It replaces the Split disclosure, its summary and the payer in its toggle of [ADR-0034](0034-the-add-form-chooses-who-it-is-for-in-tabs.md).
    - **Each choice has its own words and its own dialog**, so With and Paid by can't be taken for each other: "Who is it with?" lists the open groups and friends, "Who paid?" those who can take part, the person first, each a box to pick that closes the dialog; Split holds the mode, Who's in with the shares, and what keeps them from adding up, with a check at the end of its title row in place of the close button, since what is changed counts at once. They are bottom sheets on a phone, at least half the screen tall so a short list doesn't sit as a strip on the bottom edge, and centered dialogs from 40 rem.
    - **With is said, not asked, inside a group**: editing or duplicating an expense of a group fixes it there, so its name is plain text. The second line waits until a group is chosen.
    - **Shared with nothing chosen asks With**: the With dialog opens by itself, where the Split disclosure opened before.
    - **Add opens no dialog**: a part left to fix (no group, no payer, a split that doesn't add up) is marked, says why under the sentence and takes the focus, and the person opens it from there.
- **Settle up keeps its sheet** ([ADR-0016](0016-forms-for-a-task-open-in-a-sheet.md)): only the form of an expense leaves it.

This refines ADR-0016, which opened the form of an expense in a sheet, ADR-0026, which drew it as the `page` variant of `Dialog` on a phone and as a floating dialog from 40 rem, and ADR-0034, which folded With, Paid by and the split under one disclosure.

## Consequences

- The back button of a phone, Close and Escape are one way out, and the form has an address that a reload keeps.
- The screen under the form is not in the page while the form is open: what a person expects to find as they left it (the search, the filters, how many rows are drawn, the order of a ledger) is kept across the trip, and the list drops a filter that would hide a new expense when it comes back. Which rows were open is not kept.
- From 40 rem the form takes the central column, which leaves room for side columns later.
- No server, migration, API, outbox or sync change.

## Alternatives considered

- A view on phones and the dialog kept from 40 rem: two containers to build, test and document, and the dialogs of the split would open over another dialog on wide screens.
- The dialog kept, only its content changed: the cheapest, but with no Back and no view, which was half of what was asked.
