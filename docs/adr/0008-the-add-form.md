---
status: Accepted
date: 2026-12-02
tags: [expenses, navigation, design, groups]
specs: [bottom-navigation.md, expenses.md, header.md, shared-expenses.md]
summary: 'The add form is the screen /add at every width; one sentence says who it is for, who paid and how it is split.'
---

# ADR-0008: The add form

## Context

Logging an expense should take seconds and work one-handed ([ADR-0006](0006-expenses-and-categories.md)). A sheet has no address, and in it "With" and "Paid by" looked alike and were mixed up.

## Decision

A screen of its own:

- The form is the route `/add` at every width. Add, Edit and Duplicate open it. What they load lives in memory only, so a reload shows an empty new expense.
- A "+" adds an expense from any screen: the middle of the phone bar, the text action "Add expense" next to Expenses in the header from 40 rem. Inside an open group, or on its tab of Expenses, it opens `/add?group=<id>` and starts shared there, which is only where it starts; an unknown or closed group starts it as Just me. The logo and Expenses only lead home.
- The form falls under no section: no word of the header is current and a swipe does nothing ([ADR-0012](0012-navigation-gestures-and-settings.md)).
- Leaving (Close, Cancel, a save, Escape when nothing else is open, the back button) goes back through the history, or home when opened by its address. It drops what was typed and ends an edit or a copy; every "+" starts a new, empty form.
- A short task done from any screen, such as Settle up ([ADR-0010](0010-balances-and-the-ledger.md)), opens in a sheet: a bottom sheet on a phone, a centered dialog from 40 rem, and so do the dialogs of the sentence. A collapsible panel is for information and the actions of a row, never to hold the form of a task.

Add stays in sight and is never off. Below 40 rem the form has the whole screen, and its title row stays at the top with Close (×), the title and the check that sends it. From 40 rem the header stays and Add (Save, with Cancel for an edit or a copy) is stuck to the foot of the view. Pressing Add marks each problem on its field and moves the focus to the first, opening More options when it is there.

The fields, in order: the sentence, Amount, Description, Category, then a folded **More options** with the day, the payment and the installments. Its toggle says what it holds while closed ("Today · Now"), and it starts open when an edit or a copy holds something a new expense doesn't.

Who it is for, in one sentence ([shared expenses](../specs/shared-expenses.md)):

- The first row says "For [me]" while the expense is personal and "With [Trip]" once it is shared with a group or a friend; a shared one adds a line, "[You] paid · [equally]". Each bracketed value is a button that opens a dialog of its own, so no choice is taken for another.
- "Who is it for?" lists Just me, then the open groups and friends; while the expense is Just me, the focus in it starts on the group or friend used last on the device. "Who paid?" lists the members who haven't left, the person first. "Split" holds the mode, who is in and the shares; its title row ends with a check, since what changes counts at once.
- Nothing is guessed. A new expense starts on Just me, or in the group the "+" brings; if its group goes away meanwhile, the first part reads "Choose who it's with". Add opens no dialog: a part left to fix is marked, says why under the sentence and takes the focus.
- An entry of a group is edited or copied in its group, shown as plain text, since an entry can't change group. An edit of a personal expense has no sentence (a copy has), and neither does the form of a person with no open group or friend ([ADR-0009](0009-groups.md)).

The "+" of the phone bar is a flat accent square over the word "Add", in one of five equal columns. It is the one box with no notch, since a notch inside the edge of the bar would be an L inside an L ([ADR-0013](0013-the-visual-system.md)). There is no floating button.

## Consequences

- The back button, Close and Escape are one way out, and the form has an address that a reload keeps.
- The screen under the form is not in the page, so its search, filters and drawn rows are kept across the trip.
- Adding several expenses costs one "+" each, and going shared a tap on the first part and one on the group.

## Alternatives considered

- A floating or docked "+", or a notched block in the bar: they cover what scrolls under them, cost height, or leave the glyph off center.
- A screen on phones with the dialog kept from 40 rem: two containers, and dialogs over a dialog.
- Keeping what was typed when the form closes: the next "+" could open on an expense given up on.
- Add off until the expense can be saved: a button that says nothing about why.
- Two tabs, Just me and Shared, over the sentence: two controls for one choice, and a shared expense with no group.
