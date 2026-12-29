---
name: Overseer
description: Black and white internal tools on shadcn/ui zinc, light mode only.
colors:
  background: "oklch(1 0 0)"
  foreground: "oklch(0.141 0.005 285.823)"
  primary: "oklch(0.21 0.006 285.885)"
  primary-foreground: "oklch(0.985 0 0)"
  muted: "oklch(0.967 0.001 286.375)"
  muted-foreground: "oklch(0.552 0.016 285.938)"
  border: "oklch(0.92 0.004 286.32)"
  ring: "oklch(0.705 0.015 286.067)"
typography:
  headline:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
  label:
    fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.primary-foreground}"
    rounded: "{rounded.md}"
    height: "36px"
    padding: "8px 16px"
  button-outline:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.md}"
    height: "36px"
    padding: "8px 16px"
  card:
    backgroundColor: "{colors.background}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.xl}"
    padding: "24px"
---

# Design System: Overseer

## Overview

**The owner's designs always win.** The repository owner designs this UI. This file records what exists
today so that new work matches it. When their mockup, sketch, Figma file or instruction differs from
this file or from an Impeccable suggestion, follow theirs, then update this file.

Overseer is a set of working tools, so it looks plain on purpose: black text on white, thin gray
borders, shadcn/ui components, and no decoration. That is a decision, not a gap to fill.

The source of truth for values is `packages/ui/src/styles/globals.css`. If this file and that one
disagree, the CSS is right and this file is out of date.

## Colors

shadcn/ui zinc, light mode only.

- **Background** is white, also inside cards and popovers.
- **Foreground** is near black, for text.
- **Primary** is zinc black, for the main button and tooltips.
- **Muted** is a light gray, for hover, the current page in the top bar, and avatars.
- **Muted foreground** is mid gray, for descriptions and secondary text.
- **Border** is light gray, for dividers, cards and inputs.
- **Destructive** is the same near black as primary for now, so a delete button is black, not red.

**The One Exception Rule.** Green appears in one place: the API key badge in the top bar, when a key is
connected. A key that is not connected is gray. Any other color needs the owner's yes.

## Typography

Geist for everything, Geist Mono for code. Both load through `next/font`.

- **Headline** (24px, semibold, tight tracking): the page title, once per page.
- **Title** (18px, semibold, tight tracking): a section heading.
- **Body** (14px, regular): most text, tables and buttons (buttons use medium weight).
- **Label** (12px, medium): badges and small notes.

## Layout

- The `SuiteHeader` top bar is 56px high, with one bottom border.
- Page content sits in one centered column, 1152px at most (`max-w-6xl`), with 16px side padding.
- Spacing uses Tailwind's 4px steps.
- The section title and its main action share one row, with the full-width list below.

## Elevation & Depth

Nearly flat. Borders separate things; shadows stay small (`shadow-xs` on inputs and outline buttons,
`shadow-sm` on cards). Only dialogs use `shadow-lg`, over a half-black overlay.

## Shapes

Buttons and inputs use 8px corners, cards and dialogs use 14px. Badges and avatars are fully round.

## Components

Use the component from `packages/ui` before writing a new one.

- **Buttons:** black for the main action, outline for the rest. Icons come from `lucide-react`.
- **Icon buttons:** outline, 36px square, always with an `aria-label`.
- **Inputs:** a visible label above, a gray border, and a 3px focus ring.
- **Lists of people:** avatar rows with dividers and no column headers.
- **Delete:** always opens `ConfirmDialog` first. Clicking outside does not close it.
- **API keys:** save on Enter or when leaving the field, with no Save button.
- **Results of an action:** a toast (`sonner`).

## Do's and Don'ts

### Do:

- **Do** follow the owner's design when it differs from this file.
- **Do** use the shared tokens (`bg-primary`, `text-muted-foreground`), not hex values.
- **Do** keep the visible focus ring on everything a keyboard can reach.

### Don't:

- **Don't** add dark mode. It is parked.
- **Don't** add brand colors, gradients or a second font.
- **Don't** restyle a screen as a side effect of other work.
