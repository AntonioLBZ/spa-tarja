---
status: Accepted
date: 2026-12-02
tags: [notifications, groups, privacy]
specs: [notifications.md, offline-sync.md]
summary: 'A new entry that concerns you is told: a banner fed by a 60 s watcher in the app, and Web Push with the app closed.'
---

# ADR-0011: Notifications

## Context

A shared expense somebody else adds reaches a device only when it syncs: on open, focus, reconnect or save ([ADR-0003](0003-offline-and-sync.md)). A window left open learns nothing, and a closed app never hears of it. The owner wants to be told, with the window open and with the app closed.

A person can be in up to 20 groups and 100 friends, so asking every group every minute would be up to 120 requests a minute per open window.

## Decision

- **What is told**: an entry somebody else made, new to the device and not deleted, that concerns the person: an expense they have a share in, or a settlement they pay or are paid by, their merged dummies included. Not an entry between two other members, not the person's own entries from another device, not an edit nor a delete, and nothing on the first pull of a group, which would be its whole history. `noticesFor` (`core/groups/notices.ts`) decides it once, for the banner and the push alike.
- **In the app, a `Banner`** drops in from the top over the header, like a system notification, and a tap opens the group. It goes away by itself after 8 s, or by a swipe or Escape ([ADR-0012](0012-navigation-gestures-and-settings.md)). It doesn't show for the group whose screen is showing, and it is not a `Toast`, so it never waits for nor covers an Undo.
- **A watcher keeps the groups fresh while the window is seen.** `GET /groups` answers each group's cursor (`seq`). While the page is visible and online the device asks every 60 s, besides open, focus and reconnect, and pulls only the open groups whose cursor moved.
- **With the app closed, Web Push.** A switch per device in the settings, off by default, asks the browser's permission and sends the subscription to the server. When an entry is made (not edited), the server pushes to the devices of the members it concerns but its author, after answering. The message is encrypted and signed with Web Crypto, without a dependency, and goes only to the push services of the browsers.
- The service worker shows a push as a system notification, unless a window of the app is visible: then it asks that window to sync, and the banner tells it. Safari needs a notification for every push, so there it always shows one.

## Consequences

- One request a minute per visible window plus one per group that changed, none while the page is hidden, and one outgoing request per push subscription: well inside the free tiers ([ADR-0001](0001-scope-and-stack.md)).
- The server stores, per device that turned it on, its push address and its language; the push service of the browser carries an encrypted message it can't read. The privacy notice says so ([ADR-0004](0004-login-people-and-privacy.md)).
- On an iPhone push works only with the app added to the Home Screen.
- The details are in [notifications](../specs/notifications.md).

## Alternatives considered

- **A socket kept open**: a new kind of server for what a minute and a push already cover.
- **Telling edits and deletes too, or everything in a group**: many more interruptions.
- **The `Toast`**: it would have to wait for, or cover, the Undo of the person's own delete.
- **Asking the permission at sign-in**: browsers penalise a prompt nobody asked for, and most people turn it down.
- **A library for Web Push**: the two RFCs are about 150 lines over Web Crypto, and the libraries in use target Node.
