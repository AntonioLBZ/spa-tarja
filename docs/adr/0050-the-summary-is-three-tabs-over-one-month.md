---
status: Accepted
date: 2026-11-30
tags: [summary, budgets, charts, navigation]
refines: [ADR-0035, ADR-0043]
specs: [summary.md, budgets.md, charts.md, bottom-navigation.md, invitations.md]
summary: 'The Summary is three tabs: the month on one screen, its budgets and a year in charts; limits are set on a page of their own.'
---

# ADR-0050: The summary is three tabs over one month

## Context

The owner found the Summary, the budgets and the charts awkward and hard to follow, above all on a phone: three screens, two of them one level deeper behind links at the foot of the first, each with a month or a range of its own, so going from one to the other lost the month and the way back. What was spent in each category was only in the charts, the limits only in the bars of the Summary and the budgets screen, and the day by day of the month needed the charts and their filters. A proof of concept of a new layout was asked for, with the routes free to change and the database untouched.

## Decision

Tried by the owner on the prerelease, round by round, and kept:

- **One section, three tabs.** `/summary` holds a row of tabs, like the pinned groups over Expenses: **Month** (`/summary`), **Budgets** (`/summary/budgets`) and **Trends** (`/summary/trends`). All three sit at the depth of a section, so none has a way back, the bar marks Summary on all three and going between them slides the screen under a row that holds still. The tabs are the title: each screen's `h1` is visually hidden.
- **One month for all of them.** The month shown goes in the address (`?month=2026-10`, absent for the current one), so a tab opens on the month the other showed. The screen holds it while it is shown, so the arrows answer at once, and the address follows it, replaced rather than added to the history.
- **The Month tab answers "how is this month going" on one screen**, top to bottom: the numbers (income, restaurant card, paid back, spent, left), the income field always in sight with Save beside it and a × inside it that removes the income, the day by day of the month (the stat row with the comparison and the chart by day), the split by category and the expenses that make it. No limit is shown there: the Budgets tab has them, and the screen repeats nothing. Pressing a row of the split narrows the days and the expenses, as in the charts (ADR-0043). The chart by day always fits, so it is no box that scrolls sideways and a swipe across it still moves between screens.
- **The Budgets tab only reads**: the bars of every limit of the month, each the edge of its row as in the split (no edge of a card under it), or a quiet line when there is none, and a link, "Change the limits" ("Set limits" while there is none), to `/summary/budgets/edit`. That page is one level deeper, titled "Limits", with no tabs and the way back to the Budgets tab on the same month; it holds the form, with its Save at the end of the row of the title, so it is in sight without scrolling past the fields, and a line under it that says the limits were saved.
- **The Trends tab is a year in charts**, with little text and no list of expenses: the year between two arrows; the total of the year and its change against the same span of the year before, then two tiles, the average per month and what was saved in the year; "Spent by month", the column chart of the charts by month (up to this month, or to the last one something is charged in), whose column picked offers "Open October", the Month tab on that month; "Saved by month", a column a month on both sides of a zero line, up in the accent while something was left, down in danger below zero, none without an income, its numbers in a table under "Show the numbers" (a quiet line asks for an income when the year has none); and "What each month went on", a column a month as tall as the plot cut into the share of each category in its color, a picture whose names and numbers are in the split of the year under it. A category picked in the split narrows what was spent and fades the other categories in the columns. The charts by week or by a range of dates go away.
- **The split by category loses its strip**: each row carries, as its edge, a bar in the color of its category as long as its share of all of them, so the strip over the rows and the edge of a card would only repeat it.
- **A category picked in a split fades the others**, on the Month tab as on Trends: their bars at a third, their rows in secondary ink; the bold name and the check still say which one is picked.
- **The swipe** (ADR-0035) goes through the three tabs: Groups, Month, Budgets, Trends, Settings; from Settings it lands on Trends, so the strip reads the same both ways.
- **The old addresses** `/budgets` and `/charts` lead to the Budgets and Trends tabs.
- **`Field` takes a `clear` button**: an × at the end of the box on the line of the text, a touch target as tall as the box, named by the screen ("Remove the income"); the nickname of the account takes it too in place of its Remove ("Remove the nickname").

## Consequences

- No new endpoint and no change to the database: every number still comes from `summarizeMonth`, `budgetUses` and the reports of the charts, now shared by the Month and Trends tabs through one hook (`useSpendingReport`).
- The links at the foot of the Summary go away; the tabs replace them.
- A second `nav` landmark sits on these screens (the tabs), named "Summary".
- The core keeps its ranges by week and any span of dates (`spendingBuckets`, `comparison`), which the screens no longer ask for; what only the filters used (`defaultRange`) goes.

## Alternatives considered

- **Keeping three screens and only sharing the month**: still two levels and links at the foot.
- **One long screen with everything, the budget form included**: too long on a phone; setting limits is rare and gets its own page.
- **The income in a `Disclosure`** (the first round): one press more for a field that is short anyway.
- **Keeping the charts by range in Trends**: they repeated the Month tab (the chart by day, the expenses) and their chart took the swipe.
- **A Save kept at the foot of the screen over the fields** (the second round): it covered the fields above the bottom bar of a phone.
- **Trends as lists of months with a bar each** (the second round): too much text for what a chart says at a glance.
- **The budgets set from a row of the split, one by one in a dialog**: kept for later; the form already works and the proof of concept is about the layout.
