---
status: Proposed
date: 2026-11-30
refines: [ADR-0029, ADR-0041]
tags: [balances]
specs: [balances.md]
summary: 'The balances of a group show your own debts in sight and fold the debts between the others; no row per person.'
---

# ADR-0051: The balances of a group show your debts first

## Context

The balances of a group were a folded row per person by net balance ([ADR-0029](0029-the-balances-of-a-group-fold-by-net-balance.md)), all folded ([ADR-0041](0041-the-screen-of-a-group-leads-to-its-expenses.md)). On a phone that says the same thing several times: the balance in words above the sheet ("You are owed €78.56"), the person's own row ("You get back +€78.56") and, with a single debt, its line; a debt between two people shows under both of their rows; and to see who owes you, you open your row first. A member of a group cares about their own debts; what the others owe each other is noise for them. It can't go, though: a group of the person and placeholders only is kept by one person, who has to see every debt, and who settles them for the others.

## Decision

- **Your debts are in sight**, one line each, no row to open: "Bruno owes you", "You owe Diego", joined by the leader of dots to the `Amount` with the cues the person allows, from your side, each with its Settle up. With more than one, a line at their foot adds them up, as a receipt does ("You're owed in all"); one line is its own total. With none, the sheet says "You have nothing to settle."
- **The debts between the others are folded** under one `Disclosure`, "Between the others", its hint the number of debts while closed. Each debt is a line of its own ("Carla owes Bruno"), in plain figures, as it goes neither way for the person, with its Settle up. It starts open when the person is in no debt, so a group kept for the others shows them at once.
- **Every debt shows once**, under you or under the others, never twice, and so does its Settle up.
- **No row per person**: the net balance of each member is already in the People of the group, and the members with nothing to settle are not listed in the balances.

## Consequences

- **The balance in words leaves the screen**: the sheet already says it. It stays for assistive technology only, in a live region that says it when it changes, as after a settlement.
- The simplified view still only changes the lines; with it on, a payment between the others can leave you with nothing to open.
- A member who left with a debt still shows by their name with "(left)" on its line, with no Settle up.

## Alternatives considered

- Keep the rows by net balance and drop only the person's own: the debts between two others would still show twice.
- Drop the debts between the others: the keeper of a group of placeholders would have no way to see them.
- A switch between "Mine" and "Everyone": one more control for what a fold already does.
