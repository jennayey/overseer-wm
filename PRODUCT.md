# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The team of a small web agency. They use Overseer at a desk, during client work, and often keep it
open beside the website they are checking. It is an internal tool: clients do not sign in.

## Product Purpose

Overseer puts the agency's own tools behind one login:

- **Supertool** audits a prospect's current website and turns the audit into a proposal.
- **Rover-Dashboard** tracks projects and prospects: tasks, briefs and Drive folders.
- **Seekr** checks the finished website before handoff: links, spelling, accessibility, SEO.

It works when the team can see what is wrong or what is next without hunting for it.

## Positioning

The tools follow one website from prospect to handoff. Supertool is for before the project, Seekr is
for the finished product. They share check code but stay separate apps with separate reports.

## Operating Context

- One domain, one app per path: `/supertool`, `/dashboard`, `/seekr`, plus `/settings`.
- Scans can run for minutes. They run in an open browser tab with a progress bar.
- The team also works in Webflow, Figma, Trello and Google Drive.

## Capabilities and Constraints

- One shared team password. The Team list in settings is a directory, not a set of logins.
- Seekr has no score. It counts issues (the goal is 0) and shows warnings separately.
- Supertool scores a website out of 20.
- Shared interface parts live in `packages/ui` and every app uses them.
- Proposal and report PDFs are client documents with their own themes. `DESIGN.md` covers the app
  screens, not those PDFs.

Not decided yet:

- Brand colors for the app. Black and white is the starting point.
- Dark mode. Parked, so do not build it.
- The redesigns of Supertool and Rover-Dashboard. The owner will design them; the current screens are
  plain versions that work until then.

## Product Principles

1. The owner's designs decide how a screen looks. See `CLAUDE.md`.
2. Deleting always asks for confirmation first.
3. Say what is true: show "not connected" or nothing at all, never a guess.
4. Build a shared part once in `packages/ui`, not once per app.
