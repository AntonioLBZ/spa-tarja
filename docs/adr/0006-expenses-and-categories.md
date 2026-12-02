---
status: Accepted
date: 2026-12-02
tags: [expenses, categories]
specs: [categories.md, expenses.md, shared-expenses.md]
summary: 'Read-only default categories, an expense never refused for its category; Edit and Duplicate replace a draft, Delete has Undo.'
---

# ADR-0006: Expenses and categories

## Context

Logging an expense should take seconds and work one-handed, and an edit, a copy or a delete must not add steps or depend on the network. Every expense has a category. A person can delete a category on one device while another still holds expenses filed under it, or create one while a device is offline.

## Decision

Categories:

- The default categories can't be edited or deleted. They live in `core/` with stable ids, and their names come from the locale files, not from the database. A new default is a change of `core/` and the locales only, and its id is never renamed or reused.
- Custom categories can be created, edited and deleted. They live in D1, so `expenses.category_id` has no foreign key to the defaults.
- An expense is never refused for its category. The server checks only the shape of `category_id` (a default id or a UUID), never that the row exists. An expense whose category no longer exists shows as "Other" and keeps its id.
- A shared entry can use only a default category, which every member has, and the server does check it: defaults are never deleted, so the check can't race with a delete on another device.
- The category is suggested on the client from the text the person types, and they can change it. A category picked by hand is never replaced by a suggestion.

Expenses:

- An edit is the same idempotent `PUT /expenses/:id` as a new expense, one per row, through the outbox, so it needs no endpoint or migration and works offline ([ADR-0003](0003-offline-and-sync.md)). Editing a plan edits the whole plan, charged parts included.
- Edit and Duplicate replace a half typed expense in the form without asking. Duplicate loads the expense as a new one and saves nothing by itself.
- Delete keeps no confirmation. It can be taken back for a few seconds with Undo, and only the last delete can be undone.
- Adding an expense clears the search and the filters of the list, not its grouping.

## Consequences

- Managing custom categories needs a connection ([ADR-0003](0003-offline-and-sync.md)). An offline device files expenses under the categories it has seen.
- A plan can be edited or duplicated only when every part of it is on the device.
- Known limits, acceptable for one person: a plan edited on two devices before they sync can end up with parts of both edits, and an edit made after a delete on another device brings the expense back.
- The rules for names, colors, icons and the suggestion are in [categories](../specs/categories.md), and those of Edit, Duplicate and Delete in [expenses](../specs/expenses.md).

## Alternatives considered

- **Recurring expenses**: not needed for now according to the owner, since duplicating an expense covers it.
