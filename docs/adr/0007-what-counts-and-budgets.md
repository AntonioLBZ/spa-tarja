---
status: Accepted
date: 2026-12-02
tags: [counting, budgets, list, charts]
specs: [budgets.md, charts.md, expense-counting.md, expense-list.md]
summary: 'What counts in a month is worked out in one place and derived; budgets only warn; the week starts where the browser says.'
---

# ADR-0007: What counts in a month, budgets and the week

## Context

An expense is made on its `date` but can count on another day: a credit card expense is charged later, and a restaurant card pays for you while others pay you back part of it. Weeks group the list and the charts, and people count them from Monday, Sunday or Saturday depending on where they live. The language of the app says nothing about it: English is spoken on both sides of those lines.

## Decision

What counts:

- Each expense counts on one day: its `chargeDate` when it has one and its `date` otherwise, except for a restaurant card expense, which counts on the day it was made. What counts goes through the helpers of `core/expenses/counting.ts` in the summary, the charts and the budgets; `amountCents` and `chargeDate` are never read to add anything up.
- Your part of a restaurant card expense is what counts as spent. What the card paid for you is income of the month it is charged, and what others pay back is income of the month the expense was made. That income is derived when reading and never stored, so an expense stays one row and `PUT /expenses/:id` stays idempotent.
- Your part of a shared expense counts through the same helpers ([ADR-0009](0009-groups.md)).
- The expense list is the exception, on purpose: it shows, filters, groups and adds up by the day made, so a subtotal can differ from the summary and the charts.
- The summary, the charts and the list are computed on the device from the local expenses, with no endpoint, so they work offline and see what is not synced yet.

Budgets:

- A limit for the month's total and one for each category. Warnings are inside the app only, never a push, and a budget never blocks anything: it only warns.
- A limit holds for the following months until one sets another. An amount of 0 means no limit from that month on and is stored, since deleting the row would make the month hold the earlier limit again. It is read through `limitFor` (`core/budgets/budget.ts`).
- A limit is an amount. A percentage is shown, never typed or stored.
- A credit card expense counts in the month it is charged, and a warning says which month it speaks of.

The week:

- The first day of the week comes from the browser, never from a setting: the week info of the first of its preferred languages that names a locale, so `en-US` starts on Sunday and `es-ES` and `en-GB` on Monday. Where the browser can't tell, the week starts on Monday.
- It is read on the device and shapes only what is shown: the week groups of the list and the weeks of the charts. Nothing about it is stored or sent.

## Consequences

- Changing a limit needs a connection ([ADR-0003](0003-offline-and-sync.md)); the bars and the warnings work from the local copy.
- The same expenses can fall into different weeks on two devices whose browsers speak differently. Nothing stored depends on the week, so they never disagree on data.
- The rules are in [when an expense counts](../specs/expense-counting.md), [budgets](../specs/budgets.md), [the expense list](../specs/expense-list.md) and [charts](../specs/charts.md).

## Alternatives considered

- **A setting for the first day of the week**: one more choice to explain and keep, for something the browser already knows.
- **Following the language of the app**: English would start on Sunday for people in the United Kingdom, and the language knows no region.
