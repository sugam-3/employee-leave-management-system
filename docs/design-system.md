# Design system

The interface is meant to feel like a calm, precise tool built around what leave management actually is:
time off as bars across days, and balances as simple arithmetic.

## Principles

1. **One accent.** Lagoon teal is the only decorative colour. Green, ochre and brick appear only when they mean
   approved, pending or rejected.
2. **Hierarchy comes from type and space, not decoration.** Panels are flat with hairline borders; only floating
   things (menus, dialogs) cast a shadow.
3. **Quiet by default.** No entrance animations, hover lifts, gradients or ornamental icons.
4. **Plain words.** Sentence case everywhere; labels say what they are.

## Tokens (`frontend/src/index.css`)

| Token | Value | Use |
| --- | --- | --- |
| `primary` | `#0b6e7f` | buttons, links, focus, active navigation |
| `slate-*` | cool, teal-tinted greys; `slate-900` is a deep blue-green ink | text, borders, surfaces |
| `surface` | `#f1f5f5` | the page behind panels |
| green / amber / red | muted sage, ochre, brick | statuses and data only |
| radii | controls 6px, panels 8-10px, pills full | shape by role |

Every colour, radius, shadow and font is defined once, in the `@theme` block. Changing the palette means editing
that block.

## Type

| Role | Font |
| --- | --- |
| Page titles, key figures, dialog titles | Bricolage Grotesque, 600 |
| Interface, forms, tables | IBM Plex Sans, 14px base, tabular numerals in tables |

## Layout

- Grouped sidebar (Leave, People, Policy, My leave, Account) at 248px; a slim top bar with the breadcrumb, notifications and account menu.
- One page title per page, above the content.
- Content is capped at 1180px so lines and tables stay readable.

## Components

`Button` (primary, secondary, ghost, danger), `TextField`, `SelectField`, `TextAreaField`, `CheckboxField`,
`StatusBadge` (dot and label), `StatCard`, `Modal`, `ConfirmDialog`, `EmptyState`, `Pagination`, `ApplicationsTable`.

## Accessibility

Visible focus on every control, a skip-to-content link, text contrast of at least 4.5:1 on both the page and panel
backgrounds, and status that is never conveyed by colour alone (every badge carries a text label).
