---
name: Overseer
description: Black and white internal tools on shadcn/ui zinc, light mode only.
colors:
  background: "oklch(0.985 0 0)"
  card: "oklch(1 0 0)"
  foreground: "oklch(0.141 0.005 285.823)"
  primary: "oklch(0.21 0.006 285.885)"
  primary-foreground: "oklch(0.985 0 0)"
  muted: "oklch(0.96 0 0)"
  muted-foreground: "oklch(0.51 0.01 285.938)"
  border: "oklch(0.922 0 0)"
  ring: "oklch(0.705 0.015 286.067)"
typography:
  headline:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
  label:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
  xl: "12px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.md}"
    height: "32px"
    padding: "0 12px"
  button-outline:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    height: "32px"
    padding: "0 12px"
  card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.lg}"
    padding: "16px"
---

# Design System: Overseer

## Overview

**The owner's designs always win.** The repository owner designs this UI. This file records what exists
today so that new work matches it. When their mockup, sketch, Figma file or instruction differs from
this file or from an Impeccable suggestion, follow theirs, then update this file.

Overseer is a set of working tools that show a lot at once, so it is compact and plain on purpose: small
black text, white tables and cards on a light gray page, thin gray borders, shadcn/ui components, and no decoration. That is a decision, not a gap to fill.

The source of truth for values is `packages/ui/src/styles/globals.css`. If this file and that one
disagree, the CSS is right and this file is out of date.

## Colors

shadcn/ui zinc, light mode only.

- **Background** is a very light neutral gray, for the page, the sidebar and the top bar.
- **Card** is white. Tables, cards, lists, inputs and popovers use it (`bg-card`), so they stand out from the page.
- **Foreground** is near black, for text.
- **Primary** is zinc black, for the main button and tooltips.
- **Muted** is a light gray, for hover, filter chips, secondary buttons, and avatars.
- **Muted foreground** is mid gray, for descriptions and secondary text.
- **Border** is light gray, for dividers, cards and inputs.
- **Destructive** is the same near black as primary for now, so a delete button is black, not red.

**The Exceptions Rule.** Color appears in five places the owner approved. Green: the badge next to an API
key or the Google Chat webhook link in settings, when it is connected (gray when not), and the `StatusDot` of something Done or Active. Blue: the edit link at the end of a pick menu,
such as Edit Partners. Purple: the sparkle star beside a form label, when the dashboard filled that field in
(it goes away once someone changes the field). Yellow: the warning icon in the
missing settings banner. Any other color needs the owner's yes.

## Typography

Geist for everything, Geist Mono for code. Both load through `next/font`.

- **Headline** (18px, semibold, tight tracking): the page title, once per page. The new scan screen uses a
  larger one, centered.
- **Title** (13px, semibold): a card or section heading.
- **Body** (13px, regular; `text-sm` is 13px here, not 14px): most text, tables and buttons (buttons use medium weight).
- **Label** (12px, medium): badges, table headers and small notes.
- Inputs stay 16px on phones, so iOS does not zoom in.

## Layout

- `SuiteShell` frames every screen of every app: a sidebar on the left, the page on the right.
- **Sidebar** (224px, or 52px with icons only when collapsed; every app remembers the choice). The dropdown at
  its top switches between tools, named Dashboard (the Overseer home), Clients and Projects (the dashboard app),
  Website QA (Seekr) and Audits and Proposals (Supertool). Below it are the pages of the open tool, and Profile with Log out is at the
  bottom. On phones it is a drawer behind a menu button.
- **Top bar:** one slim row. On the left, `BarSwitcher`: All scans or All clients on a list, or the name of the open
  scan, client or project, to jump to another one. A page about the open one adds its
  name after it, such as "Client name / Proposal". On the right, all of the page's buttons (`BarActions`), then the
  tool's main button. On phones the page's buttons get their own row that scrolls sideways.
- A button that acts on one row or one section stays on that row, next to what it acts on.
- Every page, reports too, uses the full width with 16px side padding. Only settings forms and the new scan form are narrower.
- Gaps are 12px between blocks and 16px inside cards. Spacing uses Tailwind's 4px steps.
- Each app opens on its list. The Overseer home opens on an overview of every tool: four numbers, Needs attention
  with a tab per tool, projects by due date, open tasks by person, and recent scans.

## Elevation & Depth

Nearly flat. Borders separate things; shadows stay small (`shadow-xs` on inputs and outline buttons,
none on cards). Only dialogs use `shadow-lg`, over a half-black overlay.

## Shapes

Buttons and inputs use 6px corners, cards, tables and dialogs use 8px. Badges and avatars are fully round.

## Components

Use the component from `packages/ui` before writing a new one.

- **List screens:** `ListToolbar` (search, a Filters popover, a black Reset Filters and one removable chip
  per filter), a table in a white 8px-cornered border with the last column right aligned, then `ListPagination`.
- **Findings in a Seekr report:** line tabs per category, with a count badge unless it is 0, then `ListToolbar` with the
  status and level filters.
- **Status:** `StatusDot` plus a word, never a dot alone.
- **Counts on tabs:** `CountBadge`, a small 16px high pill, with 16px between tabs.
- **Task lists of a project:** line tabs, one per list, each with a count badge of the tasks not done yet. No badge at 0.
- **Months of a retainer:** the same line tabs in their own card above the project's lists, newest first, each with a count
  badge. A month's lists sit under each other inside it, each with its owner and count.
- **Retainer bar:** same shape as the missing settings banner and under it, with a black calendar icon. Only in the dashboard.
- **Adding to a grid of cards:** a dashed card of the same size at the end, as well as the button in the top bar.
- **New scan:** `ScanComposer`, with `ScanSettings` behind Custom scan. The notice and the asterisk show only
  when the scan differs from the defaults.
- **Settings:** each app has its own page with `SettingsTabs`. The last tab, Global, is the same in every app.
  The home app's settings page has API, Team and one tab per app. An app's tab shows that app's own settings as
  nested tabs (gray pill row), from the same component the app uses.
- **Missing settings:** `MissingSettings` sits under the top bar of every screen while a key or link is missing. One
  item shows right away. Two or more fold into one line with See details, which opens a divider and one compact
  row per item, its button on the right. It has no close button on purpose.
- **Long explanations:** behind a ghost button with a question mark icon, such as "How do Lists work?", that opens a dialog.
- **Buttons:** black for the main action, outline for the rest. Icons come from `lucide-react`.
- **Icon buttons:** outline, 32px square (36px on touch screens), always with an `aria-label`.
- **Inputs:** a visible label above, a gray border, and a 3px focus ring.
- **Lists of people:** avatar rows with dividers and no column headers.
- **Unsaved changes:** every form with a save button uses `useUnsavedChanges`. Cancel, Escape, a click outside, a link or the back
  button then asks "Discard unsaved changes?" first, with Keep editing and Discard changes. It never asks when nothing changed.
- **Card menu:** a card with its own actions has a ghost three-dot button at the top right, after the badges, with Edit and Delete.
  The rest of the card opens it.
- **Delete:** always opens `ConfirmDialog` first. Clicking outside does not close it.
- **API keys:** save on Enter or when leaving the field, with no Save button.
- **Results of an action:** a toast (`sonner`). Every save in settings confirms with one, also the ones that save by themselves.

## Do's and Don'ts

### Do:

- **Do** follow the owner's design when it differs from this file.
- **Do** use the shared tokens (`bg-primary`, `text-muted-foreground`), not hex values.
- **Do** keep the visible focus ring on everything a keyboard can reach.

### Don't:

- **Don't** add dark mode. It is parked.
- **Don't** add brand colors, gradients or a second font.
- **Don't** restyle a screen as a side effect of other work.
