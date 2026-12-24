# QA checklist: UI redesign

Run with `docker compose up --build` or the local servers. Accounts come from the demo data
(`employee@example.com`, `manager@example.com`, `hr@example.com`).

## 1. Matrix: every role, both themes, three widths

For each cell, open the pages listed for the role and check: nothing overflows sideways, nothing is cut off, no
white or pale blue box in dark mode, no black text on dark, text is readable.

| Role | Light | Dark | Widths: 375 px, 768 px, 1440 px |
|---|---|---|---|
| Employee | [ ] | [ ] | [ ] |
| Manager | [ ] | [ ] | [ ] |
| HR admin | [ ] | [ ] | [ ] |

Pages: Employee: dashboard, apply for leave, my applications, an application, balance, calendar, notifications,
profile, change password. Manager: dashboard, team, pending approvals, a review screen, history, team calendar.
HR: dashboard, employees, an employee form, departments, leave types, balances, settings, holidays, reports,
all applications, organization calendar.

## 2. Flows that must still work end to end

- [ ] Employee applies for leave: pick type, pick dates in the picker, see the summary, submit, land on the detail page
- [ ] Employee cancels a pending request
- [ ] Manager approves one request and rejects another (rejecting requires a reason)
- [ ] Manager cannot review their own request; it goes to HR
- [ ] HR creates an employee, edits them, deactivates and reactivates them
- [ ] HR allocates balances for a year; running it twice creates 0 the second time
- [ ] HR adds a holiday; a new request over it does not count that day
- [ ] HR changes working days; a new request reflects it
- [ ] HR exports the CSV from Reports
- [ ] Forgot password: the reset link appears in the backend window; reset works; the old password no longer does
- [ ] Sign out, then sign in again: the theme and the sidebar state are remembered

## 3. Keyboard only (put the mouse away)

- [ ] Tab from the top of any page: first stop is "Skip to main content", and Enter jumps to the content
- [ ] The focus ring is visible on every link, button, field, table sort header, day in the calendar
- [ ] Sidebar: Tab reaches every item; Enter opens it; the collapse button works with Enter and Space
- [ ] Phone width: the menu button opens the drawer, Tab stays inside it, Escape closes it and focus returns
- [ ] Every dialog: focus starts inside, Tab cycles inside, Escape closes, focus returns to the opener
- [ ] Date picker: Enter opens it, arrow keys move between days, Enter picks, Escape closes
- [ ] Account menu: Escape closes it
- [ ] Forms: pressing Enter in a field submits; errors are announced and the field border is red

## 4. Tools (Chrome)

- [ ] DevTools, Lighthouse, Accessibility: run it on 5 pages (sign-in, a list, a form, the review screen, reports)
      in light and dark. Aim for 95 or more. Note anything below that.
- [ ] Zoom the browser to 200 %: nothing overlaps, nothing is unreachable
- [ ] DevTools, Rendering, "Emulate prefers-reduced-motion: reduce": the sidebar collapse does not animate
- [ ] Print preview of a list page: not required, but note whether it is readable

## 5. Visual details

- [ ] No emoji, gradients, glow or decorative illustration anywhere
- [ ] Orange appears only on: primary buttons, links, the active menu bar, focus rings, the logo's E bar, charts
- [ ] Page titles are sentence case and 28 px; table headers are sentence case
- [ ] Numbers in tables and cards line up (tabular figures)
- [ ] The empty state, loading state and error state each look intentional on at least three pages