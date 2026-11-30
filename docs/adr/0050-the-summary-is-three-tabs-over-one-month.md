---
status: Proposed
date: 2026-11-30
tags: [summary, budgets, charts, navigation]
refines: [ADR-0035, ADR-0043]
specs: [summary.md, budgets.md, charts.md, bottom-navigation.md]
summary: 'The Summary is three tabs over one month: the month, its budgets and the trends; the old addresses lead to them.'
---

# ADR-0050: The summary is three tabs over one month

## Context

The owner found the Summary, the budgets and the charts awkward and hard to follow, above all on a phone: three screens, two of them one level deeper behind links at the foot of the first, each with a month or a range of its own, so going from one to the other lost the month and the way back. What was spent in each category was only in the charts, the limits only in the bars of the Summary and the budgets screen, and the day by day of the month needed the charts and their filters. A proof of concept of a new layout was asked for, with the routes free to change and the database untouched.

## Decision

A proof of concept, on a branch, for the owner to try on the prerelease:

- **One section, three tabs.** `/summary` holds a row of tabs, like the pinned groups over Expenses: **Month** (`/summary`), **Budgets** (`/summary/budgets`) and **Trends** (`/summary/trends`). All three sit at the depth of a section, so none has a way back, the bar marks Summary on all three and going between them slides the screen under a row that holds still. The tabs are the title: each screen's `h1` is visually hidden.
- **One month for all of them.** The month shown goes in the address (`?month=2026-10`, absent for the current one), so a tab opens on the month the other showed. The screen holds it while it is shown, so the arrows answer at once, and the address follows it, replaced rather than added to the history.
- **The Month tab answers "how is this month going" on one screen**, top to bottom: the numbers (income, restaurant card, paid back, spent, left), the income in a `Disclosure` that is open only while the month has none, the bar of the total limit, the day by day of the month (the stat row with the comparison and the chart by day), the split by category, each row with the use of its own limit under it, and the expenses that make it. Pressing a row of the split narrows the days and the expenses, as in the charts (ADR-0043).
- **The Budgets tab** has the bars of every limit of the month and, under them, the form that sets them.
- **The Trends tab** is the charts over a longer span: it opens on twelve months by month (the days are the Month tab), the grouping stays a `ChoiceGroup`, and the dates fold into a `Disclosure` that names the range while it is closed.
- **The swipe** (ADR-0035) goes through the three tabs: Groups, Month, Budgets, Trends, Settings; from Settings it lands on Trends, so the strip reads the same both ways.
- **The old addresses** `/budgets` and `/charts` lead to their tab.

## Consequences

- No new endpoint and no change to the database: every number still comes from `summarizeMonth`, `budgetUses` and the reports of the charts, now shared by the Month and Trends tabs through one hook (`useSpendingReport`).
- The links at the foot of the Summary go away; the tabs replace them.
- A second `nav` landmark sits on these screens (the tabs), named "Summary".
- If the owner keeps it, the specs it touches are rewritten in full and this ADR is accepted; if not, the branch is dropped.

## Alternatives considered

- **Keeping three screens and only sharing the month**: still two levels and links at the foot.
- **One long screen with everything, the budget form included**: too long on a phone; setting limits is rare and gets its own tab.
- **The budgets set from a row of the split, one by one in a dialog**: kept for later; the form already works and the proof of concept is about the layout.
