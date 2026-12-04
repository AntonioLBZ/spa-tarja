---
tags: [summary]
adrs: [ADR-0010, ADR-0013, ADR-0014]
code: [core/reports/, src/features/summary/, src/features/trends/]
summary: 'The Summary and its tabs: a month on one screen, its budgets and a year in charts.'
---

# Summary

- `/summary`, linked from the header, is the Month tab of the Summary, beside Budgets and Trends ([ADR-0014](../adr/0014-list-summary-and-charts.md)). It shows one month at a time. It opens on the current month, whose name sits between two arrow buttons (previous and next, at least `--size-touch` wide); the month goes in the address (`?month=YYYY-MM`, absent for the current one), which follows the screen by replacing the entry of the history rather than adding one ([ADR-0014](../adr/0014-list-summary-and-charts.md)), so the other tabs open on it.
- The month's numbers are `Card` rows, each its bottom edge ([ADR-0013](../adr/0013-the-visual-system.md)): income (what the person set, or "Not set"), restaurant card (what the card paid for you of the expenses charged in the month, only when there is some), paid back by others (what others paid back of the restaurant card expenses made in the month, only when there is some), spent, and left.
    - Left is the row that matters: bold, an `Amount` with the color and the sign the person allows ([ADR-0010](../adr/0010-balances-and-the-ledger.md)): "+€270.00" in `--color-money-in` while something is left, "−€35.00" in `--color-money-out` below zero, the sign read aloud since no word says it, and the plain minus of the locale below zero when the sign is off; zero has no cue. The other rows have none. It stays hidden, with a hint, until the income is set.
    - The rows are `--size-2` apart and the arrows of the month and the income field with its buttons are `--size-4` apart, also when the income row wraps.
- Under the rows, one form sets the income, always in sight: an amount field (`required`, with the browser's own validation off, so assistive technology says it is needed and the message of the form is the only one) and Save beside it. Once there is an income, an × inside the field ("Remove the income", the `clear` of `Field`) takes it away. Setting it needs a connection ([when an expense counts](expense-counting.md)), so offline the form is disabled, the field as well as its buttons, and says why; the numbers themselves still show from the local copy.
- Under the numbers come "Day by day": the stat row and the chart by day of the month, as in the [charts](charts.md); then "By category": the split of the charts; then the expenses the days count. Pressing a row of the split narrows the days and the expenses to its category.
- The numbers include your part of the shared expenses ([when an expense counts](expense-counting.md)). A settlement is not in them.
- **The Trends tab** (`/summary/trends`) is a year in charts ([ADR-0014](../adr/0014-list-summary-and-charts.md)), top to bottom:
    - The year between two arrows (opens on this one).
    - The stat row of the year: its total and the change against the same span of the year before, as in the [charts](charts.md).
    - Two tiles, `Card`s side by side: the average per month (the total over the months shown) and, while any month has an income, what was saved in the year (the sum of what was left of those months, with its sign and color).
    - "Spent by month": the spending chart by month from January to this month, or to the last one something is charged in, whose column picked offers a small `ButtonLink`, "Open October", to the Month tab on that month.
    - "Saved by month": a column a month on both sides of a zero line (`aria-hidden`, in the accent above zero and `--color-danger` below, none for a month without an income) and its table under "Show the numbers", or a quiet line that asks for an income when the year has none.
    - "What each month went on": a column a month as tall as the plot, cut into the share of each category in its color, the biggest at the bottom (`aria-hidden`), over the split of the year, whose pick narrows the total and what was spent and fades the other categories in the columns.
- While a category is picked in a split, here or on the Month tab, the others fade: their bars at a third of their color, their rows in secondary ink and their badges at half.
