---
status: Accepted
date: 2026-12-02
tags: [navigation, motion, settings, notifications]
specs: [bottom-navigation.md, notifications.md, settings.md]
summary: 'Below 40 rem a swipe moves between screens, following the finger; toasts and banners are swiped away; settings are pages.'
---

# ADR-0012: Navigation, gestures and settings

## Context

On a phone the screens of the bar slide as one strip, so a sideways swipe is the natural way along it, and a toast or a banner should go the way the notifications of a phone do. `/settings` had grown into one long column.

## Decision

A swipe moves between screens:

- Below 40 rem, a sideways swipe on a section screen goes to its neighbour along one strip: Expenses, its pinned tabs ([ADR-0009](0009-groups.md)), Groups, the tabs of the Summary ([ADR-0014](0014-list-summary-and-charts.md)), Settings. The ends stop, and coming back to Expenses lands on the tab shown last. A deeper screen, the page of an invitation and the add form ([ADR-0008](0008-the-add-form.md)) take no swipe.
- The screen follows the finger, through a held view transition, and when let go goes on if the swipe counts (30 % of the width, or a flick) or goes back with the old screen's scroll kept. Without view transitions, or with reduced motion, it changes once the finger lifts.
- It never starts in the outer 24 px of each side (the system's back gesture), on a field, a dialog, a box that scrolls sideways or what is marked `data-no-swipe`, nor with a mouse or a pen.

A toast or a banner is swiped away:

- The banner goes to a side or up, the toast to a side or down, so each can be pushed back toward the edge it came from. Past a third of its width or half its height it goes where it was let go; short of that, it comes back. A toast that stays until answered can be swiped only when it names what a swipe answers (the offer of a new version, where it means Later).
- The dismiss button, Escape and the 8 seconds stay: the swipe is one more way, never the only one.
- The toast stays at the bottom: it answers what the person just did, so Undo is near the thumb that pressed Delete. The banner tells what somebody else did ([ADR-0011](0011-notifications.md)) and comes from the top.

Settings are pages:

- `/settings` holds three cards, each a link with a line under it saying what the page holds: Appearance and language, Categories and Account. Notifications follows them, never between them, then About Tarja. The pages are one level deeper.
- Appearance and language holds the language first, then the theme, the typeface and the amounts. Categories is the manager, and `/categories` redirects to it. Account holds the nickname, Your data (downloads, printable view, privacy notice) and the session.
- About Tarja is four rows: Status, Source code, Design system and, last, Version.

## Consequences

- A section screen can't use a sideways drag of its own.
- A person in a language they can't read finds it one tap deeper; each language is named in itself.

## Alternatives considered

- A swipe on deeper screens: they have no neighbour, and the left edge there is the system's back.
- A gesture library: it moves elements, so it needs both screens in the page at once.
- The toast at the top: far from the thumb, and it mixes what you did with what others did.
- One settings page with folded sections, or a page for every section: a page as long as before, or a screen of links.
