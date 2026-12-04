-- When a user pinned a group to their Expenses screen, null when they didn't
ALTER TABLE shared_members ADD COLUMN pinned_at INTEGER;
