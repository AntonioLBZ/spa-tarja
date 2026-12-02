---
status: Accepted
date: 2026-12-02
tags: [groups, people, navigation, scope]
specs: [expense-counting.md, expense-list.md, groups.md, header.md, invitations.md, shared-expenses.md]
summary: 'A group is a ledger its members share: your part counts, settlements count for nobody; two groups can be pinned.'
---

# ADR-0009: Groups

## Context

Every row belongs to one user, but the owner wants to split expenses with others, keep an account per group, settle up, and split with someone who doesn't use the app. The groups used most should be one tap from Expenses.

## Decision

Scope:

- In: groups, split expenses, balances, settling up, and splitting with one person without a group. The currency is the app's ([ADR-0001](0001-scope-and-stack.md)).
- Left for later: several people paying one expense, splits by shares or weights, recurring shared expenses, receipts, comments, paying through the app, and merging anything but a dummy into a real member ([ADR-0004](0004-login-people-and-privacy.md)).

Model:

- A group has **members**: users, or dummies ([ADR-0004](0004-login-people-and-privacy.md)). Its **entries**, expenses and settlements, belong to it and name people by member, never by user id. Nobody writes another user's `expenses` row.
- An entry says who paid and how it is divided, in cents: equally by default, by percentage or by exact amounts, leaving someone out if needed. The cents left of an equal split go to members drawn at random. Shares are stored, never a percentage.
- A **friend** is a group of two with no name. Splitting with a person outside any group is an expense in that group: same screens, and it can't grow.
- Roles are `owner` and `member`. Any member writes entries and adds dummies and their own friends. Only the owner renames the group, removes others, switches the simplified debts, hands it over and deletes it. In a friend either person does what the owner does.
- A member row is never deleted: leaving sets `left_at` and the entries keep naming them. Leaving, being removed and deleting need the balances involved at zero (deleting only when another member uses the app). A member who left can be added again, on the same row. A member reads the whole history, from before they joined too.

What counts:

- Your part of a shared expense counts as spent on the day it was made, whoever paid; a settlement counts for nobody. It is derived on the device, never stored as a personal row, and enters the lists as an expense, so everything that adds up counts it through the same helpers ([ADR-0007](0007-what-counts-and-budgets.md)). A shared expense has no installments, and a card counts only for the payer; for everyone else it is paid now.

Debts:

- A group shows who owes whom, pair by pair ([ADR-0010](0010-balances-and-the-ledger.md)). The owner can switch **simplified debts** on, the same balances as the fewest payments: a view, never a rewrite of entries, and a setting of the group, so all read the same payments.
- A settlement is an entry between any two members who are in, possibly for more than the debt.

Closing:

- Deleting a group deletes no expense. A group deleted, or that a person left, is **closed**: read-only for them, and its expenses stay in their own while they keep **Show in my expenses**, a switch per group and person, on by default.

Pinned groups:

- A person pins an open group or friend for themselves, **at most two**, so each name keeps about ten characters in the tabs at 320 px. It is kept on the server and needs a connection ([ADR-0003](0003-offline-and-sync.md)). A group that closes for the person is unpinned.
- While something is pinned, the title of Expenses is a row of tabs: Expenses, then the groups as pinned. A tab shows the group itself, not a filter of Expenses, so the bar and the header stay on Expenses; the "+" starts an expense in that group ([ADR-0008](0008-the-add-form.md)).

Making a group and adding people:

- The action of a section of Groups (New, Invite) is a small ghost `add` button in its heading row, never a row of the list.
- Making a group is a screen, `/groups/new`, not a sheet: it makes a place the person goes on to, and the search opens over it without a dialog over a dialog.
- People are added by one **search**, the same on the new group and in the People of a group: open friends first, so the real person is found before a dummy to merge later, then "Add by name", a dummy. A row is a button, and the sheet stays open after each add. The owner of a group with dummies is asked whether a friend joins as a new member or in place of one ([ADR-0004](0004-login-people-and-privacy.md)).

## Consequences

- With simplified debts off a big group shows many small debts; on, a few payments that may name someone you shared nothing with.
- The rules are in [groups](../specs/groups.md), [shared expenses](../specs/shared-expenses.md) and [when an expense counts](../specs/expense-counting.md).

## Alternatives considered

- **A personal expense row per participant**: someone else would write other users' rows, and an edit would fan out.
- **Group fields on `expenses`**: a row with several owners.
- **Friends as their own concept**: two engines to keep equal.
- **A cash view** (what each paid): a dinner would weigh on whoever paid.
- **Always simplified debts, or a switch per device**: a debt may name someone you never shared with, and members would be told different payments.
- **Pins kept on the device**: each device would show different tabs.
- **A combobox of friends**: an options list built by hand, and unclear whether a name that is also a friend's was added as one.
