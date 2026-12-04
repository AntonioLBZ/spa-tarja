---
status: Accepted
date: 2026-12-02
tags: [deploy]
specs: [repository-structure.md, testing-and-ci.md]
summary: 'GitHub Actions deploys production only for a new version, migrations first; branches deploy a prerelease; public Storybook.'
---

# ADR-0005: Deploys and versions

## Context

The owner works alone, wants production to change only when they say a version is ready, and wants to try unreleased work on a phone first. Migrations must reach production before the code that needs them ([ADR-0002](0002-data.md)), and free tiers only is a rule ([ADR-0001](0001-scope-and-stack.md)). Google matches a redirect URI exactly and accepts no wildcard, so a prerelease needs one fixed address. The repository is public.

## Decision

- **GitHub Actions deploys production**, and nothing else does: the Worker has no Git connection in Cloudflare. A push to `main` runs the checks and deploys only when the `version` of `package.json` has no GitHub Release yet: the migrations first (a failed one stops the deploy), then the Worker, then the release and its tag.
- **Releasing is one commit**, `chore: release x.y.z`, made when the owner asks. Any other push to `main` runs the checks and deploys nothing, not even the prerelease. The version is `MAJOR.MINOR.PATCH` in `package.json` and nothing else holds it.
- **No pull requests.** Work lands on `main`. Any other branch pushed to the repository deploys the prerelease, replacing what was there and without waiting for the checks, and comes back with a merge commit, never a rebase and a force push. That workflow runs on pushes only, as GitHub gives no secret to a workflow a fork starts.
- **The prerelease is a second Worker**, `tarja-prerelease`, at `https://tarja-prerelease.albz.app`, with its own D1 database, secrets and Google OAuth client, so it shares nothing with production. One script, `pnpm deploy:prerelease`, builds, migrates and deploys it, one deploy at a time; tests fail if it binds the production database or if its workflow can reach production. It says what it is (name, logo, icon, and the commit in its version).
- **The Storybook of the design system** ([ADR-0013](0013-the-visual-system.md)) **is public** at `https://tarja-storybook.albz.app`, a Worker of static files with no code, database or secret. It deploys after each release, never from a branch, and a broken story never stops the app.

## Consequences

- Production runs exactly the code of a version, and the version the Settings show is the one deployed. A fix reaches production only with a patch release, and unreleased commits on `main` are seen nowhere but on a laptop: to try them on a phone, push them to a branch.
- A release whose deploy fails creates no GitHub Release, so the next push to `main` deploys it again. Migrations reach production only with a release, and the rule of [ADR-0002](0002-data.md) (add, never rename or drop) holds.
- The output of a normal build binds the production database, so `wrangler deploy --env prerelease` over it would point the prerelease at production data. Never run it by hand.
- Every branch shares the prerelease database, which is disposable: two branches with different migrations can collide, and then it is wiped.

## Alternatives considered

- **Cloudflare Workers Builds**: one Git connection deploys one Worker, so the prerelease needs a second one configured by hand, and its logs can't be read with `wrangler`.
- **Worker Previews** (in open beta, with an address that changes if the Preview is recreated) and **Better Auth's OAuth proxy plugin** (a secret shared with production): both for signing a preview in.
- **Only a branch named `prerelease` deploys**, or **unreleased `main` commits deploying it**: the owner chose any branch and keeps `main` out.
- **Deploying when the last commit changed the `version`** misses a release commit pushed under later ones; **a pushed tag** is one more thing to push on every release; **a tool that versions through a pull request** is a pull request and a bot's merge per release, for one person.
- **Cloudflare Access in front of the prerelease** is not confirmed to need no payment method. **The Storybook under a path of the app**: the service worker would precache it and the policy of the pages would block it.
