# Design system

Calm, warm and precise. Graphite and ivory carry the interface; burnt orange is a deliberate accent, never a
default.

## Principles

1. **Orange is an accent.** Primary buttons, the active navigation marker, focus rings and the logo detail.
   Statuses use their own muted greens, ochres and bricks.
2. **Hierarchy comes from type and space.** Flat panels with hairline borders. Only floating things cast shadows.
3. **Quiet by default.** No gradients, glass, glow, hover lifts, emoji or decorative illustration.
4. **Plain words.** Sentence case everywhere.

## Tokens (`frontend/src/index.css`)

Two layers. Layer 1 is the brand palette. Layer 2 is semantic tokens with a value per theme. Components use
layer 2 only.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `bg` | #F5EFE5 | #191817 | page |
| `card` | #FFFCF7 | #242321 | panels, dialogs, menus |
| `surface-2` | #EEE6DA | #302D29 | hover, quiet panels |
| `fg` / `fg-2` | #242321 / #716A60 | #F5EFE5 / #C5BBAE | primary / secondary text |
| `fg-3` | #948B80 | #968B7F | placeholders and disabled only (below 4.5:1) |
| `line` | #E4DACE | #403A34 | borders |
| `accent` + `on-accent` | #B85D38 + white | #D17A53 + #191817 | button fill and its label |
| `accent-hover` | #A64F30 | #E08A64 | button hover |
| `accent-ink` | #A64F30 | #D98A62 | links and orange text |
| `accent-mark` | #C66A43 | #D17A53 | indicators, focus ring, logo detail |
| `sidebar` | #242321 | #171615 | navigation |

Status colours exist as `success`, `warning`, `danger` and `neutral`, each with `bg`, `fg`, `line` and `dot`.
Calendar and chart colours are `data-1` to `data-8`, each with `soft`, `ink` and `line`.

## Rules that come from contrast measurements

- Orange text on ivory fails (3.3:1). Orange is for fills and marks; text uses `accent-ink`.
- White on `#D17A53` fails (3.2:1), so dark-theme buttons use a graphite label.
- Input borders use `line-input`, stronger than card borders.

## Theme

Light is the default. The choice is stored under `elms-theme` and applied by a small script in `index.html`
before the page paints. `ThemeProvider` keeps it in sync; `ThemeToggle` switches it.

## Layout

- **Sidebar:** 248px, graphite, grouped navigation. From 1024px up it collapses to a 68px icon rail (the choice is
  remembered under `elms-sidebar-collapsed`). Below 1024px it is a drawer that closes on Escape, on the backdrop
  and after navigating, and locks page scrolling while open.
- **Top bar:** 56px. Sidebar toggle and breadcrumb on the left; theme, notifications and account on the right. The
  portal name drops out of the breadcrumb on phones.
- **Content:** one `h1` per page, content capped at 1240px, 32px page padding on desktop.

## Type

Inter (self-hosted). Page title 28px semibold, section 18px, card heading 15-16px, body 14px, navigation
13.5px, caption 12px, key figures 28px with tabular numerals.

## Old class names

`bg-white`, `text-slate-*`, `bg-green-50` and the like are mapped onto the tokens, so older pages follow the
theme. New code uses the semantic names (`bg-card`, `text-fg-2`, `border-line`). The mapping is removed once
every page has moved over (Phase 4 and 5).
