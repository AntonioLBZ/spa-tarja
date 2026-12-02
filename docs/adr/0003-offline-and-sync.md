---
status: Accepted
date: 2026-12-02
tags: [sync, data, groups]
specs: [offline-sync.md, shared-expenses.md]
summary: 'Client UUIDs, idempotent PUT, soft deletes, outboxes, last write wins, a seq cursor; shaping a group needs a connection.'
---

# ADR-0003: Offline first: outboxes, last write wins and a seq cursor

## Context

Expenses are logged on the go, and a dinner is split at the table, often with a poor signal, so a save must never wait for the network. Safari has no Background Sync. A group has several writers, and the server decides who is in it and who may write.

## Decision

- An id is a UUID made on the client and is the primary key. `PUT /expenses/:id` creates the row or updates it, only when it belongs to the caller: an existing id owned by another user is rejected, never overwritten. Retrying is therefore safe.
- A delete is soft: the same `PUT` with `deletedAt` set. There is no `DELETE` route for expenses.
- A save goes into the outbox, an IndexedDB record of the latest version of each unsynced write, stored under the signed-in user's id. The screen shows the cached server data with the outbox on top. An entry leaves the outbox only when the server answered it, and only if it wasn't edited meanwhile.
- Conflicts: the last edit wins by `updatedAt`, the device's clock. The server applies a write only when its `updatedAt` is strictly newer than the stored one.
- Sync pages through the server's changes by `seq`, a per-user counter the server bumps on every write, never by `updatedAt`.
- The sync is the `queryFn` of the `expenses` query, so every trigger TanStack Query has (open, focus, reconnect, a save) runs it.
- **Shared entries** (the expenses and settlements of a group) follow the same rules with the group as the scope: `PUT /groups/:groupId/entries/:id`, soft deletes, the later `updatedAt` wins, and a device pulls each group by that group's `seq`. They go through a second outbox, the same code over another key.
- The server checks on every entry write that the caller is a member and that the entry names only members. An entry it refuses for good (the group is gone, the caller left, a member is unknown) is dropped from the outbox and the person is told. A group the caller is not in answers `404`, so its existence isn't told. A shared entry's category is checked too ([ADR-0006](0006-expenses-and-categories.md)).
- **What needs a connection**, and is refused on the device before anything is sent: the custom categories, the monthly income and the budgets, and anything that shapes a group (groups, members, invitations, merging a dummy, the nickname, the switches Show in my expenses, Archive and Pin, the simplified debts switch) and deleting the account. They are done rarely and decide who may do what.

## Consequences

- No API may depend on the server assigning ids.
- A device whose clock runs behind loses to rows written ahead of it, silently, so an edit or an undo takes an `updatedAt` later than the version it replaces ([expenses](../specs/expenses.md)).
- Known limits, acceptable for friends: two people editing one entry before they sync end with the later edit, and an entry written offline for a member who has since left is refused.
- A device pulls once per group on every sync, well inside the free tiers ([ADR-0001](0001-scope-and-stack.md)). A change by someone else arrives at the next sync, or sooner through [ADR-0011](0011-notifications.md).

## Alternatives considered

- **Syncing by `updatedAt`**: an edit made offline last week arrives with an old `updatedAt`, and a device whose cursor is already past it would never pull it.
- **An outbox for categories, income and budgets** (they change a few times a year) or **one outbox for expenses and entries** (it would change the stored format of an outbox that holds data on every device).
- **Everything online for groups** would fail exactly where the dinner is logged; **a log of operations (CRDT)** is far more than a group of friends needs.
