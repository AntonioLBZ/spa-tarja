---
tags: [architecture, deploy]
adrs: [ADR-0005, ADR-0013]
code: [package.json, wrangler.jsonc, vite.config.ts, .github/workflows/, design-system/wrangler.jsonc]
summary: 'The layout, the import rules, production, the prerelease and the Storybook, releases, versions and dependencies.'
---

# Repository structure

```
server/          Worker (Hono): app.ts (routes and AppType), index.ts (entry)
src/             SPA: routes/ (file-based), features/, components/, lib/, assets/ (styles, locales)
db/              D1 SQL migrations (db/migrations)
core/            pure logic shared by client and server
design-system/   Storybook and the stories of the components (a pnpm workspace package)
public/          static files
docs/            the ADRs, the specs and the tests of the docs and the deploy configuration
.agents/skills/  the skills of the project for coding agents (find-docs, stories-docs)
```

- `server/` doesn't import from `src/`. `src/` only imports **types** from `@server/*`.
- `server/` holds at its root only the entry (`index.ts`), the app and its routes chained (`app.ts`), the bindings (`env.ts`) and the types of the secrets (`secrets.d.ts`); the rest is in folders, imported by path (`@server/auth/user`):
    - `auth`: Better Auth, the user of a request and the signed token of an invitation link.
    - `security`: the headers of every answer and the refusal of a write from another origin.
    - `push`: what a new entry pushes, to which devices, and the VAPID and Web Push code that sends it.
    - `basics`: base64url.
    - `db`: the queries of each table and the daily clean-up.
    - `routes`: the routes of each part of the API.
    - `test`: the tests of `app.ts`, the one file of the root that has them.
    - `testing`: the helpers of the `server` tests; not a test folder.
- `src/lib` holds only folders, one per subject, each with an `index.ts` that the rest of the app imports (`@/lib/navigation`; `testing` has none, its helpers are imported file by file) and a `test/` folder for its tests ([testing and CI](testing-and-ci.md)); inside a folder, a file reaches its siblings with `./`:
    - `a11y`: how the focus last moved, what a heading does when its screen arrives (take the focus or say its text), and a value that waits for the typing to stop.
    - `amounts`: the cues of an amount the person chose (color, sign, arrow, symbol).
    - `api`: the typed client of `/api`, its calls, the queries and the query client.
    - `app-info`: the version of the build, whether it is the prerelease, the repository and the contact.
    - `auth`: the session, its cache and the path of an invitation to come back to.
    - `files`: a file handed to the person, and the words of a range of days.
    - `i18n`: the locale, its messages and the first day of the week.
    - `motion`: the duration tokens read from CSS, a fade-out, and a toast or banner swiped away.
    - `navigation`: the slide of a change of screen, the swipe between screens and how a screen was reached.
    - `offline`: the outboxes, the sync, the persisted cache and the per-user storage.
    - `push`: the subscription of the device to Web Push and when it is suggested.
    - `random`: a random seed.
    - `testing`: the helpers of the `front` tests and the stories (fakes, `renderApp`, the setup file); not a test folder.
    - `theme`: the theme and its first paint.
    - `viewport`: the width, the header hidden on scroll, the on-screen keyboard and a scroller that overflows.
- A feature in `src/features` is imported file by file (`@/features/profile/profile`), with no `index.ts`, so one feature never loads another whole. A feature that grows splits into folders by theme and its root then holds only folders, each with its `test/`. The features split so far:
    - `groups`:
        - `data`: reading and writing groups and entries, and what the server or the device refused.
        - `words`: how people are named and what an entry does, in words.
        - `list`: the Groups screen and the screen of a new group.
        - `invites`: inviting a friend and the screen of the link.
        - `screen`: the screen of one group and its gate.
        - `ledger`: the expenses of a group, their row and their filters.
        - `balances`: the balances and Settle up.
        - `people`: the members of a group, the search that adds them and merging a dummy.
        - `settings`: the settings of a group, closing it and its table to print or download.
        - `pins`: the groups pinned as tabs of Expenses.
        - `share`: the shared part of the expense form, and your part of a shared expense in the lists.
    - `expenses`:
        - `data`: the person's own expenses, with their part of the shared ones, and how a draft becomes expenses and is saved.
        - `form`: the form of an expense, its payment and the suggested category.
        - `sheet`: the sheet that holds the form and the "+" that opens it.
        - `list`: the list of expenses, its rows, its groups by day and week, how it writes a day and the status of the sync.
        - `filters`: the search and the filters of the list.
- `core/` imports nothing from React, Hono or Workers (ESLint enforces it). Both sides import it as `@core/*`; the server also reaches its own subfolders as `@server/*`, so `../` is never needed. Its root holds only folders, and a file is imported by its path (`@core/basics/money`), with no `index.ts`, so the Worker and the app each load only what they use:
    - `basics`: money, days, months, text and the seeded random numbers.
    - `expenses`: an expense, its installments, merging what the server sends, income and what counts in a month.
    - `categories`: the default categories, a custom one, their style and the suggestion of one from the text or the history.
    - `budgets`: the limit a month holds and the warning of an added expense.
    - `lists`: what the list of expenses and the ledger of a group filter, group and add up, and the search.
    - `reports`: what the summary and the charts add up.
    - `groups`: groups, members, entries, your part of a shared expense, the split, the balances, the debts shown, the notices and invitations.
    - `account`: deleting an account and the header that names its user, the nickname and the push subscriptions.
    - `export`: the JSON and CSV files and the table of a group.
    - `testing`: the random inputs of the tests; not a test folder.
- `wrangler.jsonc` sets `run_worker_first: ["/api/*"]` and `not_found_handling: "single-page-application"`: any path that isn't `/api/*` or a file falls back to `index.html`, and an unknown `/api/…` answers 404 from the Worker.
- `public/_headers` sets the security headers and the `Content-Security-Policy` of the static files (the HTML above all); the build copies it to the assets folder, putting the hash of the page's inline script in the policy, and Cloudflare applies it there without serving it. The Worker sets the same ones on its own `/api` answers, with a stricter policy ([authentication](authentication.md)).
- `public/robots.txt` lets crawlers read the app and keeps them off `/api/` and the links of invitations (`/join/`); without it the path would fall back to `index.html`, which a crawler reads as a broken `robots.txt`. The prerelease ships the same file.
- `worker-configuration.d.ts` (runtime and binding types) is generated with `pnpm types:gen` and committed. Regenerate it after editing `wrangler.jsonc`.

## The design system

- `design-system/` imports from `src/` and `core/` (as `@/*` and `@core/*`); nothing imports from it. A `packages` entry in `pnpm-workspace.yaml` makes it a workspace member, and the root script `storybook` delegates to it. It has its own Vite config and `tsconfig.json` (the `@/*` and `@core/*` paths point up into `src/` and `core/`), without the Cloudflare, router and PWA plugins of the app.
- `.storybook/` holds the config and the preview. `stories/getting-started.mdx`, outside every folder, is the first page and the readme of the design system. The preview sets the order of the sidebar: Getting started, Foundations (Colors, Typography, Iconography, Spacing, Motion), Components, Features.
- **A foundation**, `stories/foundations/<name>/`, has two files and no playground, plus the CSS of its samples:
    - `meta-docs.stories.tsx`, titled `Foundations/<Name>`: one sample per category of tokens, kept out of the sidebar (`tags: ['!dev']`).
    - `overview.mdx`, attached to it as "Overview": what the foundation is, Usage (how a component uses its tokens and the rules of `DESIGN.md` for them) and a section for each category with its sample, its code hidden.
    - The samples read the tokens from `tokens.css` itself (`@stories/shared/tokens`) and the icons from their lists, so a new token or icon appears on its own; a category that takes no prefix of its own (the rest of the colors) is what the others leave.
- **A shared component**, `stories/components/<name>/`, has three files:
    - `playground.stories.tsx`, titled `Components/<Name>`, whose one story `Playground` has controls for the props worth trying.
    - `meta-docs.stories.tsx`, titled `Components/<Name>/Examples`: the examples of the overview, kept out of the sidebar (`tags: ['!dev']`), naming the `component` whose props the table reads.
    - `overview.mdx` (`@storybook/addon-docs`), attached to the playground as "Overview": what it is in a sentence or two, Usage with its basic example and its code shown, a section for each special case that is about the component and used in the app, and the Props table last.
- **A piece of a feature**, `stories/features/<name>/`, has two files and no playground: `meta-docs.stories.tsx`, titled `Features/<Name>` (as the examples of a component), and `overview.mdx` in the shape of a component's: what the piece is and where the app shows it, Usage, a section for each case of data or prop that changes what is seen, and the Props table last.
- The MDX imports only its two neighbours, since the `@/` alias doesn't resolve in an `.mdx`.
- **In every playground** a prop that needs another comes with it (a glyph comes with its icon and its name), a list is picked from named cases, never typed as JSON, a callback is `fn()`, which the Actions panel logs, and it, a ref, an id and a class are hidden. What a component keeps itself, like the open state of a `Disclosure`, is kept in the args (`useArgs`) so the control follows what is clicked.
- **Pieces that read data** are shown inside `AppData`, which mounts the signed-in person with the fakes of `src/lib/testing` (the fake sign-in, memory storage and a fake server behind `fetch` for `/api/*` only), seeded from the `appData` parameter of the story through `withAppData`, so no request leaves the page. Each example renders in a frame of its own (`docs.story.inline: false`, with its `iframeHeight`), since the fake server, the outbox and the connection belong to the page and two examples on one page would share them.
- **The stories** are built from `stories/shared`, imported as `@stories/shared/*`: `SampleFrame` stands for the page around what sits on a fixed edge (the bottom bar, the toast, the banner), `StoryStack`, `StoryRow`, `StoryRoom` and `StoryNarrow` space what a story puts together, `RouterFrame` is the smallest router for a link to point at, `AppData`, `withAppData` and the fixtures give a piece its signed-in person and its data, `tokens` reads the tokens of `tokens.css` for the foundations, and `ICON_CONTROL` and `iconOf` are the control of an icon. No story styles an element inline. A story names `component` in its `Meta` only when its args are that component's props. What opens in the top layer can't show two at once, so each example of a `Dialog` opens from its own button.
- **The preview** imports `main.css` and wraps every story in the real `LocaleProvider`, `ThemeProvider` and `AmountsProvider`. The toolbar sets the theme, how amounts show which way they go (ADR-0010) and the language (these two named `features:`, since only the features read them), and the viewport (320, 390, 640 and 1024 px). The three choices are written to the same storage the app reads and the providers start again, so a story's own state is lost when one changes.
- `pnpm storybook` serves it on port 6006, with telemetry off; `storybook-static` is the build output and stays out of git, Prettier and ESLint.

## Production, the prerelease and the Storybook

The rules of what deploys and when are in [ADR-0005](../adr/0005-deploys-and-versions.md); the CI jobs are in [testing and CI](testing-and-ci.md#ci-and-the-hook).

- **Production** is `https://tarja.albz.app`, a custom domain of the Worker attached in the Cloudflare dashboard, not in `wrangler.jsonc`; `albz.app` also holds the owner's portfolio. The address `tarja.antoniolbz.workers.dev` is off (`workers_dev` is `false` in `wrangler.jsonc`, since without it each deploy decides). The D1 database `tarja` is bound as `DB` with its `database_id` committed in `wrangler.jsonc` (an id, not a secret).
    - The `release` job of `ci.yml` applies the migrations (`pnpm db:migrate:remote`) and deploys (`pnpm deploy:prod`), with the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, only when the `version` job finds no GitHub Release for the `version` of `package.json` ([testing and CI](testing-and-ci.md#ci-and-the-hook)).
    - `d1 migrations apply` does nothing when none is pending, and a failed migration stops the deploy. One release runs at a time; a push queued behind it that a newer push overtakes is dropped, and the newer release applies whatever migrations are pending, since every release applies all of them.
    - The migrations go first so the new code never meets an old schema, so each one works with the code still running: add, never rename or drop.
    - By hand, as a fallback, it is `pnpm db:migrate:remote`, then `pnpm deploy:prod`. Secrets go up with `wrangler secret put`. The Worker has no Git connection in Cloudflare (Settings, Builds): with one, each push would be deployed twice.
- **Prerelease** is `https://tarja-prerelease.albz.app`, the `prerelease` environment of `wrangler.jsonc`: a second Worker, `tarja-prerelease`, with its own D1 database `tarja-prerelease` bound as `DB` (its own `database_id` under `env.prerelease`, which a test requires to differ from production's), `workers_dev` off, and its address as a custom-domain route in that environment, so only its own deploy touches it (production's domain stays in the dashboard).
    - **The workflow.** `.github/workflows/prerelease.yml` runs `pnpm deploy:prerelease` on a push to any branch but `main`, without waiting for the checks, so that a branch in progress can be tried. It never runs on a pull request, so a run started by a fork cannot hold the secrets, and it uses the same two repository secrets as the release. One deploy runs at a time and the newest push goes next. The Node version is `.nvmrc`, `26`, like CI. The token has to write D1 and Workers, and the custom domain of the prerelease.
    - **The script.** `pnpm deploy:prerelease` builds with `CLOUDFLARE_ENV=prerelease` (the Cloudflare Vite plugin then writes the config of that environment, and the build knows it is the prerelease, which the app shows: [header](header.md)), applies the migrations with `wrangler d1 migrations apply DB --remote --env prerelease` (the `d1` commands read the root `wrangler.jsonc`, so without `--env` they would reach production) and deploys with `wrangler deploy --env prerelease`. `pnpm db:migrate:prerelease` is the middle step alone. Never deploy that environment over a normal build: its output binds the production database.
    - **Secrets.** `wrangler secret put <NAME> --env prerelease`, for its own `BETTER_AUTH_SECRET` and the id and secret of its own Google client ([authentication](authentication.md)). The Worker has to exist, so they go up after its first deploy.
    - **The database is disposable.** Every branch uses the same one; if two branches carry different migrations of the same number, wipe it and let the next deploy migrate it again.
    - **What tells it apart.** The logo reads `Tarja-pre` ([header](header.md)); the manifest `name` and `short_name` and the page title are `Tarja Pre`, so the two apps sit side by side on a phone; its icons are the files of `public/prerelease/` (the same set as in `public/`, from a `favicon.svg` whose diagonal line is red instead of blue, made with `pnpm pwa:icons`), which the HTML and the manifest of that build use in place of the usual ones (production ships that folder too, unused); and its version in the Settings carries the commit it was built from (below).
- **Storybook** is `https://tarja-storybook.albz.app`, public, a third Worker, `tarja-storybook`, configured in `design-system/wrangler.jsonc`: the static files of `design-system/storybook-static` and nothing else (no code, no binding, no secret), `workers_dev` off and its address as a custom-domain route.
    - `pnpm deploy:storybook` builds it (`pnpm --filter design-system build`) and deploys it (`wrangler deploy --config design-system/wrangler.jsonc`). The job `storybook` of `ci.yml` runs that script after `release`, so it shows the design of the version in production; a branch never deploys it.
    - `tag` doesn't wait for it, so a broken story leaves the release done: a failure outside the code is mended by running the job again, and one in the code by fixing it on `main` and running the script by hand (a push of a version already released deploys nothing), or with the next release.
    - **Its look** comes from `.storybook/`. `main.ts` writes `tokens.css`, the `version` of `package.json` (shown under the logo), the faces (the logo's and Plex Mono, copied through `staticDirs`), the favicon (`design-system/public/favicon.svg`, the app's with the diagonal `#009e73`) and the class of the logo into the head of the frame. `palette.ts` reads the colors of each theme from `tokens.css` (through `token-values.ts`, which the foundations use too, as `@storybook-config/*`) and `themes.ts` makes the Storybook themes of them and the logo of the sidebar header.
    - **The toolbars.** The `theme` global is one Theme toolbar for the theme of the app and its dark tone (light, dark and dark · pure black, with no System; `APPEARANCES` in `themes.ts`). The `typeface` global is a Typeface toolbar (monospace, the default, or proportional) that every story, components included, is set in, written on the root of the frame as the app does ([ADR-0013](../adr/0013-the-visual-system.md)). `manager.ts` sets the frame's theme from it and `docs-container.tsx` does the same for the Docs pages. Every preview reads the toolbar from the frame's channel (`frame-globals.ts`), since a story a Docs page shows in an iframe of its own (`inline: false`) never hears it.
    - One rule of its own (`stories/shared/docs.css`): a hairline over the code under a story, which Storybook paints black on black in the dark theme.
    - **Its headers** are `design-system/public/_headers`, which Storybook copies to the build as a static folder: framed only by its own origin, since the manager shows each story in an `iframe` of it, `nosniff` and `strict-origin`; not the policy of the app's pages, which would block Storybook's inline scripts.

## Versions

- The number of the app is the `version` of `package.json`, `MAJOR.MINOR.PATCH` (a test requires that shape), and nothing else holds it. It moves only in a commit of its own, `chore: release 1.1.0`, which the owner asks for when a set of changes deserves a number: minor for a feature, patch for a fix, major for a change that remakes the app. That commit is the marker of the release (`git log --grep "chore: release"`), and the push of it is what deploys production ([ADR-0005](../adr/0005-deploys-and-versions.md)). A branch tried on the prerelease comes back to `main` with a merge commit (`git merge`), never a rebase and a force push.
- There is no changelog file: the history is the changelog, its subjects are conventional commits, and the notes of a release are generated from them.
- **Tag and release.** The job `tag` of `ci.yml` runs after `release` (so only once the deploy has worked) on a push to `main` whose version is new. It reads the `version` again, and if no GitHub Release named `vX.Y.Z` exists it creates one with `gh release create --target <the commit> --generate-notes`, which also creates the tag on that commit. A push that leaves the number as it was finds the release in the `version` job and deploys nothing, so only the push of a `chore: release` commit deploys and makes one. `tag` is the one job with `contents: write` (the workflow's default is `contents: read`), holds no secret of Cloudflare, and a pull request never starts it.
- **How it reaches the app.** `vite.config.ts` reads `package.json` and defines `import.meta.env.VITE_APP_VERSION` in the build, next to `VITE_PRERELEASE`; `src/lib/app-info/version.ts` (`appVersion`) reads it and the Settings show it ([settings](settings.md)). Tests set it with `vi.stubEnv`, and where nothing is set (tests, Storybook) it reads `dev`.
- **The commit, in the prerelease only.** The prerelease build also defines `VITE_APP_COMMIT`, the first 7 characters of the commit it was built from (`GITHUB_SHA` in GitHub Actions, else `git rev-parse HEAD`; nothing when neither answers), and `appVersion` writes it after the number as semver build metadata, `1.0.0+abc1234`. Every push to a branch is a new prerelease of the same number, so the commit tells them apart on a phone. Production leaves it out on purpose: a release that changes no code then builds the same files, so the service worker finds nothing new and nobody is asked to update.

## Dependencies

- pnpm only, with `save-exact` in `.npmrc`: dependencies are added with `pnpm add -E`. The versions are in `package.json`.
- Install scripts are allowed only for `workerd` and `esbuild`, in `pnpm-workspace.yaml`. pnpm 12 also offers "agent skills" shipped by some packages; the two that offer them, `@tanstack/react-router` and `@tanstack/router-plugin`, are denied, since the build doesn't need them.
- `design-system/` pins the same `react`, `react-dom` and `vite` as the root, so pnpm keeps one copy of React.
- Held back, as of 2026-11-26: TypeScript stays on 6.0, because `typescript-eslint` 8.74 requires `<6.1` (7.0 exists). Stylelint stays on 17 (and `stylelint-config-standard` on 40, which goes with it), because `stylelint-selector-bem-pattern` 5.0, its latest, requires `^17`.
- Overridden, as of 2026-12-01: `glob` is forced to 14.0.6 under `workbox-build` (which asks for `^11`) and under `@joshwooding/vite-plugin-react-docgen-typescript` (which `@storybook/react-vite` holds at `^0.7.0`, asking for `^13`), in `overrides` of `pnpm-workspace.yaml`, because the versions they ask for, and the `minimatch` under them, have known vulnerabilities. Both call only `globSync`, and the build precaches the same files. Drop an override once its parent asks for `glob` 14.0.6 or later.
- **Deprecated APIs are checked by hand on every dependency update**, since the lint rule that can do it reads types and made the lint about three times slower. For the code, `pnpm exec eslint "**/*.{ts,tsx}" --parser-options projectService:true --parser-options "tsconfigRootDir:$PWD" --rule "@typescript-eslint/no-deprecated: error"` lists every use of something marked `@deprecated`; for the packages, `grep -B4 "deprecated:" pnpm-lock.yaml` shows the deprecated ones.
- The import rules of ESLint (the order and the zones that keep `server/`, `core/`, `src/lib`, `src/components` and `design-system/` apart) come from `eslint-plugin-import-x`, with the paths resolved by `eslint-import-resolver-typescript`.
- Tests use `@cloudflare/vitest-plugin`. `vite-plugin-pwa` goes with `workbox-build` and `workbox-window` at the same version, and the icons come from `@vite-pwa/assets-generator`.
