---
tags: [counting]
adrs: [ADR-0007, ADR-0009]
code: [core/expenses/counting.ts, core/expenses/]
summary: 'What counts in a month and on which day: cards, installments, income and your part of shared expenses.'
---

# When an expense counts

An expense is made on its `date` but can count on another day. The list keeps showing it on the day it was made; the totals and the charts use the day it counts ([ADR-0007](../adr/0007-what-counts-and-budgets.md)).

- **Deferred expenses** (migration `0005`) add `payment` (`direct`, the default, `credit` for a credit card or `voucher` for a restaurant card) and `charge_date`, the day it is charged when that isn't `date`: the day a credit card expense counts on, and the month whose income a restaurant card expense adds to.
    - A `credit` or `voucher` expense must have a `charge_date`, and no `charge_date` can come before `date`. The form proposes the same day of the next month and the person can pick any date.
    - Older clients that don't send the two columns write `direct` and no `charge_date`, which is what they always meant.
- **Counted on** is `charge_date` when there is one and `date` otherwise, except for a restaurant card, which counts on `date` (`countedOn` in `core/expenses/counting.ts`). A month's spending is what counts in that month, whatever category it has: the whole amount of a `direct` or `credit` expense, your part of a `voucher` one (`countedCents`). What counts goes through these helpers in the summary, the charts and the budgets; `amount_cents` and `charge_date` are read directly only to say them in a row's details (what the card paid, the day it is charged), never to add anything up.
- **Your part of a restaurant card** (migration `0008`): `personal_cents` is what was yours of what the card paid, when others pay you back the rest (a dinner for two paid with the card, the friend sending their half). It is valid only on a `voucher` expense and only from 0 to `amount_cents`; the API answers 400 otherwise. NULL means the same as `amount_cents`, with no backfill, so the rows written before it and older clients that don't send it keep their full amount; a write from a client that doesn't send it stores NULL, which is what that client always meant.
- **A restaurant card also counts as income.** What the card paid for you, your part, is income of the month it is charged, dated the 1st of the month of `charge_date` whatever its day (`voucherIncomeOn`). What others pay back, `amount_cents` minus your part, is income of the month the expense was made (`paidBackCents`). That income is derived when reading, never stored, so an expense stays one row and `PUT /expenses/:id` stays idempotent.
    - What is left over in a month is its income, plus the restaurant-card income of the month, plus what was paid back in it, minus all the expenses counted in it.
    - Example: a 40 € dinner on 12 October with the card, your part 20 €, charged on 12 November, counts 20 spent and 20 paid back in October, and 20 of restaurant-card income in November.
- **Installments** (migration `0006`) are plain expenses linked by a `plan_id` (a UUID made on the client), with `plan_part` (1 to `plan_parts`) and `plan_parts` (2 to 36). Each part has its own amount and its own `charge_date`, one per month starting at the purchase date, and counts in its own month. Each part is one idempotent `PUT`, so a plan syncs, retries and conflicts like any expense. The list shows a plan as one row on the purchase day with its total, and deleting it soft-deletes every part.
    - Splitting is done on the client, in cents, the remainder going to the first parts; the form shows what is still unassigned and refuses to save until the parts add up to the total, and refuses a part that goes over it.
    - The form offers up to twelve payments, and only for an expense paid at once, since a credit or restaurant card already has its own charge date; changing the total or the number of payments splits again.
- **Income** (migration `0007`) is a table `income` with one row per user and month (`month` as `YYYY-MM`, `amount_cents`, `currency`, `updated_at`). Like the custom categories, setting it needs a connection: `GET /income`, an idempotent `PUT /income/:month` and `DELETE /income/:month`. The list sits in the persisted cache, so the leftover can be read offline.
- **Shared expenses** ([ADR-0009](../adr/0009-groups.md)) count your part, whoever paid. `core/groups/shared-expense.ts` turns the entries of the groups on the device into expenses in the shape of this page, so `countedOn`, `countedCents`, `voucherIncomeOn` and `paidBackCents` give the result with no change.
    - For everybody but the payer, and for a payer who paid at once, the row is `direct`: your part as the amount, on the day it was made.
    - For a payer with a credit card it is `credit`: their part as the amount, on the charge date.
    - For a payer with a restaurant card it is `voucher`: the total as the amount and their part as `personalCents`, so their part counts as spent on the day it was made, the same part is income of the month it is charged, and what the others owe is the amount "paid back" on the day it was made, exactly as for a restaurant card expense of one person alone.
    - A settlement gives no row and counts as neither spent nor income, and an expense where your part is zero gives none either (a payer with a card always has a part).
    - Nothing is stored: the rows are derived on the device, so they work offline and see what is not synced yet, and a group gives rows only while its switch Show in my expenses is on for the person, open, closed or archived ([groups](groups.md)).
