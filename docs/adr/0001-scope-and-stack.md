---
status: Accepted
date: 2026-12-02
tags: [scope, architecture]
specs: [export.md, repository-structure.md]
summary: 'What the app covers and leaves out; a SPA on one Cloudflare Worker with static assets, a Hono API and D1, on free tiers.'
---

# ADR-0001: Scope and stack

## Context

Tarja is an installable web app to log everyday expenses and split them with other people in groups, and it works offline ([README](../../README.md)). Everything sits behind a login, so there is no SEO to serve. Categorization runs on the client and the app must work offline, so a server-side first render would add nothing. Cloudflare has put Pages in maintenance and focuses its investment on Workers.

As of 2026-10, the free limits are: D1 gives 5 M rows read and 100 k rows written per day and 500 MB per database; Workers give 100 k requests per day.

## Decision

Scope:

- Out of scope: importing a backup and several currencies. There are no PWA shortcuts on the installed icon, and recurring expenses are left out ([ADR-0006](0006-expenses-and-categories.md)).
- Export only. Settings offers a backup (JSON) and a spreadsheet (CSV), built on the device from what it already holds, so they work offline and send nothing to the server. The backup holds what is stored and nothing derived, so a later import could restore a database from it. The formats are in [export](../specs/export.md).

Stack:

- A single-page app, not server-side rendering.
- One Cloudflare Worker serves the static assets and the API (`/api/*`) from the same origin. The session lives in an `httpOnly` cookie, with no CORS and no tokens in the browser.
- Workers with static assets, not Pages. Production is `https://tarja.albz.app`, a custom domain of the Worker; `workers.dev` is off.
- Vite and React on the client, with TanStack Router (file-based) and TanStack Query. Hono is only the API layer, and the client uses `hc<AppType>` to get the route types without a framework. D1 is the database.
- Free tiers only. If something needs payment, it is dropped.

## Consequences

- `wrangler.jsonc` sends only `/api/*` to the Worker first, and any other path that isn't a file falls back to `index.html`. The layout of the repository and its import rules are in [repository structure](../specs/repository-structure.md).
- D1 counts every row a query scans as a read, so queries are indexed by user ([ADR-0002](0002-data.md)).

## Alternatives considered

- **Next.js 16**: SSR and RSC would go unused and, on Workers, it needs the OpenNext adapter.
- **React Router 7 in framework mode**: its `loader` and `action` assume the network on every navigation, while here reads always come from local storage ([ADR-0003](0003-offline-and-sync.md)).
- **Cloudflare Pages**: in maintenance.
