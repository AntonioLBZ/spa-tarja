---
status: Accepted
date: 2026-12-02
tags: [design, motion, settings, architecture]
specs: [header.md, repository-structure.md, settings.md]
summary: 'Flat, sharp, monospace: a gray accent, a notch drawn as used, two dark tones, an ink drift; Storybook.'
---

# ADR-0013: The visual system

## Context

Tarja is flat, sharp, set in monospace, ink on paper, with a thick edge (the notch) on the left and at the bottom of what can be pressed, and color is rare. [`DESIGN.md`](../../design-system/DESIGN.md) and `tokens.css` hold the rules and values; this keeps the decisions and why.

## Decision

Where it lives:

- `design-system/` is a private pnpm workspace package with Storybook 10, no test addon (it overlaps the `front` tests) and a theme and typeface toolbar. Its stories import the components, so `src/` carries no Storybook file and nothing imports from the package. It is public and deploys with each release ([ADR-0005](0005-deploys-and-versions.md)).
- Shared components take their copy by props (no `use-intl`, no virtual module); only the links (`ButtonLink`, `TabLink`, `BottomNav`) know the router.

Flat color, one accent:

- Solid fills only, no gradients, no blur; borders and two surface tones separate things. Every color is a semantic `--color-*` token defined once with `light-dark()`.
- The accent is gray, always. The "App color" setting is gone: amounts have colors of their own ([ADR-0010](0010-balances-and-the-ledger.md)), and an accent of the same family beside them would read as one more meaning. A `tarja:accent` stored by an older version is ignored and removed at start.
- The one exception to "no shadows" is a soft one, `--shadow-popup`. It is cast by what opens over the page (the list of a `Select`, the `Banner`) and by an edge with content scrolled under it (the sticky header, the bottom bar, the foot of a sheet, the title row of a full-screen page), only while something is under it. The ink hairline stays as the edge where scroll-driven animations are missing.

The notch is drawn as it is used:

- A `Button`, a `ButtonLink`, a `Field` and the toggle of a `Disclosure` rest as their bottom edge alone and grow the left edge: to half the height on hover where the device hovers, to the whole height while pressed, while a `Field` has the focus and while a `Disclosure` is open. A full notch at rest made every box equally loud.
- A `Field`'s label floats inside its box and stays a real `<label>`. Its focus ring shows only when the focus came from the keyboard, since a text field claims `:focus-visible` on a tap too.
- A `Card` is its bottom edge alone, always: it is no control, and a stack of full notches read as thick Ls.
- Other boxes keep the full notch. An action inside another edge or on paper is a ghost button: no L inside an L.

Dark and typeface:

- The dark theme has two tones. Standard, a dark gray, is the default for everyone; black, true black, is a "Pure black" checkbox under the theme in Settings → Appearance, for Dark and for System on a dark device.
- Monospace (IBM Plex Mono) is the default and the look is drawn for it. IBM Plex Sans is the only alternative, loaded only when used, with tabular digits so amounts line up.
- The choices are named for what they look like, never after a screen or a font.
- The inline script of `index.html` puts the saved theme, tone and typeface on the page before the first paint, so no choice flashes.

Motion:

- A change of theme, or of tone while dark, reveals the new look as flat ink growing from where the person pressed, a view transition over `--duration-reveal`. Where that can't run, or right after another ink, the colors fade; two themes that look the same show nothing.
- A toast that goes away by itself is ink draining from the right over its 8 s, with a bare `check` before the message when it reports something done. A pinned toast is all ink; with reduced motion none drains.

## Consequences

- Where a device can't hover, a button at rest is its bottom line alone and the L shows only while pressed.
- A tap during an ink ends it at once; its cost on a low-end phone is to check.
- Theme and typeface are preferences of the device, named in the privacy notice ([ADR-0004](0004-login-people-and-privacy.md)); the accent no longer is.

## Alternatives considered

- **A `packages/ui`**: with one consumer it gains nothing. **Stories beside the components**: `src/` would carry Storybook's files.
- **Keeping the accent presets**: each must be checked against both amount palettes in both themes.
- **No edge shadow, an ink rule, a fade, or a shadow always on**: they say less, break solid fills, or are an elevation.
- **The full L at rest with a tint on hover, the notch only on the primary button, or a half edge at rest on touch**: hover said little, or it broke the rule too far.
- **A `Field` label waiting in a shorter box or always above, or the focus as an accent L**: not chosen.
- **A hairline under cards, an L that grows on cards, a full L on a closed `Disclosure` or half of it while open**: too faint, a card isn't pressed, louder than its buttons, or like hover.
- **Black as a fourth theme**: System could give only one tone. **Keeping those who chose Dark on black**: the default would depend on history.
- **The system face, Atkinson Hyperlegible Next, or several alternatives**: different on each system, off the look, more to check.
- **A veil, a circle or a WebGL shader for the theme, or only the fade**: translucent strokes, plain, a canvas screenshot, not seen.
- **A toast as a bar on the tab bar, a card, a strip under the header, or a corner chip**: chrome, loses the one filled message, far from the thumb, or moves the actions.
