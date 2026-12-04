---
status: Accepted
date: 2026-12-02
tags: [export, groups, list]
specs: [export.md, settings.md]
summary: 'A group exports as one table, the same for everyone; your expenses print as the list shows them.'
---

# ADR-0015: Export

## Context

The JSON and the CSV of the settings are the person's own, and there is no import ([ADR-0001](0001-scope-and-stack.md)). Neither shows a group to somebody who doesn't use the app, or lets a person take one group to a spreadsheet, and the CSV has a row per part of a plan where the list has one row at its full price ([ADR-0007](0007-what-counts-and-budgets.md)).

## Decision

A group is one table, the same whoever makes it:

- Nothing in it is the person's: no "your part", no "You", no payment method.
- **A column per person, each cell what the entry does to their balance**: whoever paid is credited the whole and every share is debited, as in the [balances](../specs/balances.md). A settlement is a row like any other, so every column adds up.
- **The filters of the ledger** ([ADR-0010](0010-balances-and-the-ledger.md)), all empty at the start, which is the whole group. Narrowed by the days alone, a first day adds a row with the balance each person held then, and the last row is the balance at the end. Narrowed by anything else, the rows are only some of what moved the balances, so there is no opening balance and the last row is **the total of these rows**: the table never says "balance" of a number its rows don't make.
- **A page of its own**, `/groups/$groupId/export`, from the settings of the group, open or closed: **Print**, which opens the browser's print (a PDF is saved there too), and **Download CSV**, the same table with signed columns. On paper only the table is left, in the light theme's colors.
- Each cell shows its sign, and the color and the symbol follow Settings → Amounts ([ADR-0010](0010-balances-and-the-ledger.md)).

Your expenses print as the list shows them:

- A page of its own, `/settings/account/print`, from a third action of Your data, "Printable view".
- **The rows of the list**: the person's expenses and their part of the shared ones that show in their expenses, a plan as one row at its full price on the day it was made, and no settlements. A last row, **Total**, is what the list's subtotals add up to, so it can differ from the summary as the list does.
- **The filters of the list**, without the grouping. It opens on the month the list opens on, so a whole history doesn't go to paper by default.
- **Print only**: the CSV of the account stays the one file of the expenses.

Both are built on the device from what it holds, so they work offline and send nothing.

## Consequences

- The ledger on the screen keeps a settlement neutral ([ADR-0010](0010-balances-and-the-ledger.md)), while this table signs it: here the columns have to add up.
- What is printed for the person matches the list, not the CSV, and has the person's side in it, unlike the table of a group.
- The details are in [export](../specs/export.md).

## Alternatives considered

- **A column per person with their share**: a settlement fits no column and the columns don't add up to the balances.
- **A table per person**: built from the side of whoever exports it, it is not the same for everyone.
- **Print styles on the screen of the group**: its ledger is folded and shows a page at a time, so it would print half of it.
- **A PDF made by a library**: a dependency for what the browser does.
- **A CSV of the printed table**: a third format of the expenses, beside the one that exists.
