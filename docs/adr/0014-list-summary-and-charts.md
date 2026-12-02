---
status: Accepted
date: 2026-12-02
tags: [list, filters, summary, charts, budgets]
specs: [budgets.md, charts.md, expense-list.md, summary.md]
summary: 'List filters open in a sheet; the Summary is three tabs over one month; the charts pick a category and list what they count.'
---

# ADR-0014: List, summary and charts

## Context

A panel of filters that opens in the page pushes the list below the fold. A summary spread over three screens, two a level deeper, loses the month between them. And a chart's number can't be traced to its expenses through the list: the list counts by the day made, the charts by the day an expense counts on ([ADR-0007](0007-what-counts-and-budgets.md)).

## Decision

The list filters:

- They open in a sheet (the `sheet` `Dialog`, [ADR-0008](0008-the-add-form.md)) from a ghost icon button by the search field, the same at every width; the button shows how many are on, and there are no chips.
- Each choice applies at once, and the sheet says "Showing x of y". "Clear filters" and "Close" are stuck to its foot.
- A tap outside closes a dialog by default. One whose closing would lose an edit (Settle up) opts out.

The Summary is three tabs over one month:

- `/summary` holds **Month**, **Budgets** and **Trends**, all at the depth of a section, so none has a way back. The tabs are the title, the row of tabs holds still while the screen slides under it, and a swipe goes through them ([ADR-0012](0012-navigation-gestures-and-settings.md)).
- The month goes in the address (`?month=`), so a tab opens on the month the other showed. The screen holds it while shown, so the arrows answer at once, and the address follows it, replaced rather than added to the history.
- **Month** answers "how is this month going" on one screen: the numbers, the income, the day by day, the split by category and its expenses. It shows no limit.
- **Budgets** only reads: the bars, and a link to a page one level deeper where the limits are set.
- **Trends** is a year in charts, with no list of expenses. The charts by week or by range of dates are gone.

The charts:

- **The comparison follows the calendar**: whole months against as many calendar months before, any other range against as many days; a running range only up to today.
- **The split picks the category.** Each row is a toggle, one at a time, that narrows the columns, the total, the comparison and the expenses to that category and fades the others.
- **The Month tab lists what its chart counts**: a ticket for each row that has anything, by `countedOn` at `countedCents`, so a ticket's total is its column. The rows open nothing, since changing an expense from the charts would move the numbers being read, and a selected column doesn't narrow them.

## Consequences

- The list never moves when the filters open. From 40 rem the dialog covers it, so the sheet shows the count.
- The numbers of the charts and the expenses under them agree.
- No endpoint or database change; the core keeps ranges no screen asks for now.

## Alternatives considered

- **A panel under the search row, or a side column from 64 rem**: the list goes below the fold, or every layout changes.
- **A tap outside closing every dialog**: it would throw away a settlement half typed.
- **The expense list with the category as a filter, or the expenses in a dialog, a page, a `Disclosure` or a flat list**: the list counts by the day made; the owner chose the foot of the screen.
- **A running month compared with the whole month before**: early in a month it reads as a fall that isn't one.
- **Three screens sharing the month, or one long screen with the budgets form**: still two levels, or too long for something rare.
- **The income in a `Disclosure`, or Save kept at the foot**: one press more, or it covered the fields.
- **Trends as lists of months, or the charts by range kept there**: too much text, or a repeat of the Month tab.
