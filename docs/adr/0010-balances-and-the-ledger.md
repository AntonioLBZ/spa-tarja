---
status: Accepted
date: 2026-12-02
tags: [balances, ledger, filters, design, settings]
specs: [balances.md, groups.md, settings.md, shared-expenses.md, summary.md]
summary: 'Amounts show color, sign and arrow; balances are your row and the others; a ledger row shows what it does to you.'
---

# ADR-0010: Balances and the ledger

## Context

The screen of a group has to say fast who owes whom and what each entry did to the person's balance. In a column of amounts, words alone are slow to read; a cue next to the amount lets the eye tell who gets money back and who pays. Not everybody wants color, and red and green are what color-vision deficiencies confuse most. On a phone, balances that repeat push the latest expenses below the fold.

## Decision

Amounts show which way they go:

- A shared `Amount` has three cues, each on its own: a color, a sign and an arrow, from the side of whoever the line is about. The words never go, and no cue alone says which way. The arrow shows only in the balances of a group.
- Settings → Amounts: color, sign and arrows (on) and a palette for color blindness (off), preferences of the device. The person also picks the symbol (€, $, £, ¥), which only changes what is drawn.
- The cues also show on the Left of the summary, the saved amount of Trends, Groups and the ledger; the list, budgets, charts and forms have none: every expense is money going out.

The balances of a group:

- A balance is what a member paid, settlements included, minus their shares; a group's add up to zero, and `core/groups` works them out on the device and the server.
- **Your row**, folded: your balance as a short sentence with its amount; opening it shows each of your debts. **"Between the others"** is a second fold of the debts that don't involve you, in plain figures, open when you are in no debt, so a group kept for others shows them at once. Nobody else has a row: their balance is in the People of the group.
- Every debt shows once, with its own Settle up; Settle up is also a small action of the balances, so a payment that matches no line has a way in. The simplified view changes only the lines, never your balance.

The ledger of a group:

- Its title row holds the order as tabs, **Recent** and **By date**, and one button for the search and the filters of the ledger (type, category, days, paid by, with), so the screen stays short; they are lost on leaving it.
- A row has **one amount, what the entry does to your balance**, with color and sign and no arrow: "+€10.00" when you paid, "−€1.67" when someone else did. Its quiet line says who paid, or "Just you" or "Not in it" when your balance doesn't move and there is no amount.
- A **settlement** is a quieter row with its whole amount neutral, as paying a debt back is not earning. The total of a day adds what its expenses do to you; settlements count for nobody there.

## Consequences

- The ledger and the list read alike, though the list adds up what counts for the person in the month and the ledger what moves their balance.
- `--color-danger` stays for errors; an amount that is owed takes `--color-money-out`. A push keeps the currency's own symbol.
- The rules are in [balances](../specs/balances.md) and [shared expenses](../specs/shared-expenses.md). The table of the export signs every cell ([ADR-0015](0015-export.md)).

## Alternatives considered

- **An ink chip** for what comes in and goes out: one more box among the notched ones, and it says less than an arrow.
- **A row for every person** in the balances: a debt between two others would show twice.
- **Dropping the debts between the others**: the keeper of a group of dummies could not see them.
