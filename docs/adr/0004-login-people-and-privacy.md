---
status: Accepted
date: 2026-12-02
tags: [auth, people, privacy]
specs: [authentication.md, groups.md, invitations.md, settings.md]
summary: 'Google sign-in only; friends only from an accepted link; dummies only inside a group; nicknames; account deletion.'
---

# ADR-0004: Login, people and privacy

## Context

Everything sits behind a login, every row belongs to a user, and the app must open with no network. The app holds the names of people who are not its user, so a person must be able to leave and take their data with them.

## Decision

Login:

- Google OAuth only, no own passwords, through Better Auth on Hono at `/api/auth/*`; any Google account can sign in. Only the name, the email and the account id are kept, never Google's tokens or the address of the picture.
- A session is an `httpOnly` cookie valid for 30 days. Its 5 minute cache means a revoked session can stay valid for up to 5 minutes.
- The profile is kept in `localStorage`, so the app opens signed in with no network, and only a definite answer signs the user out, never a network error or a `5xx`. Local data is stored under the user id and deleted at sign-out only if both outboxes are empty.
- The privacy notice says only what the code does, and a change to what is stored, logged or sent changes it in the same commit ([settings](../specs/settings.md)).

People:

- **Invitations are for being friends**, and are a link: whoever accepts becomes the maker's friend, a new group of two. Nobody is made a friend by typing a name. A person without the app is a **dummy**, who lives only inside a group and is added there by name. There are no invitations to a group or for a dummy.
- A user may set a **nickname**, not unique and not searchable: the name their friends see, else their first name, never stored. A skippable sheet asks for one after each sign-in while there is none ([invitations](../specs/invitations.md)). There is no way to look a person up, and no email is shown.
- **A group holds dummies and friends only.** A member adds a dummy by name, or one of their own friends, who is a member at once: being friends is the consent. A friend who left or was removed can be added again ([groups](../specs/groups.md)).
- A dummy can be **merged into a real member of the same group**, and only that. It is marked as merged and its id means the target from then on; no entry is rewritten, and a merge can't be undone.
- A person can **delete their account**: their data goes, their member in a group becomes "Deleted user" and the entries stay as the record of the others. A group where nobody else has an account is erased ([authentication](../specs/authentication.md)).

## Consequences

- Google's console must list `<origin>/api/auth/callback/google` for each origin in use; the prerelease has its own client ([ADR-0005](0005-deploys-and-versions.md)).
- Signing out, invitations, the nickname, merging and deleting an account need a connection ([ADR-0003](0003-offline-and-sync.md)); the first because only the server can end an `httpOnly` cookie.
- No email is sent (free tiers only, [ADR-0001](0001-scope-and-stack.md)), so the person sends the link themselves.
- A friend added to a group can't refuse, only leave once their balance is zero. That is the trust the friendship stands for.
- Deleting an account is irreversible.

## Alternatives considered

- **Guest mode** (local data only, moved to the account on sign-in): every feature would need a guest behaviour, and guest data can be lost with the browser's storage. Revisit only if strangers should be able to try the app.
- **Finding users by a username or the email** tells whoever asks whether an account exists; **an invitation by email** needs a mail service, which isn't free; **an invitation to a group** leaks the group to whoever sees the link.
- **Friends made by typing a name** have no account; **links only for a dummy** make a person who uses the app a fake friend first; **rewriting the entries to merge** breaks the writes waiting in an outbox; **deleting a person's entries with their account** would change other people's balances.
- **For the nickname prompt**: Google's `given_name` needs a new column and Google may leave it out; a field filled in advance means the person isn't the one writing the name; a remembered skip, or asking at every open, asks the wrong number of times (it asks after each sign-in while there is none); a mandatory nickname can't be skipped.
