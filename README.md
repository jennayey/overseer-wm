# Overseer

One monorepo for the Overseer suite. Each app is its own Vercel deploy, and the home app
serves them all on one domain by path (Next.js multi-zones):

| Path | App | Folder |
| --- | --- | --- |
| `/`, `/login`, `/settings` | Home app (overview of every tool, owns the domain) | `apps/web` |
| `/seekr` | Seekr (QA) | `apps/seekr` |
| `/dashboard` | Rover-Dashboard (projects) | `apps/dashboard` |
| `/supertool` | Supertool (audits and proposals) | `apps/supertool` |

Shared code lives in `packages/`:

- `ui`: shadcn/ui components and the zinc black and white theme (light mode only). `unsaved-changes` asks before anyone loses edits in a form.
- `auth`: one shared team password, a signed session cookie, and the proxy guard every app uses.
- `db`: Supabase Postgres client and every schema migration (schemas `shared`, `seekr`, `dashboard`, `supertool`).
- `settings`: global settings (PageSpeed and Gemini keys), the banner about missing keys and links, and the team list. Values are read only on the server. The team list is a directory only, not logins.
- `browser`: the headless Chromium launcher (local and Vercel), the private URL guard, and bot block detection.
- `checks`: checks with one output shape for Seekr and Supertool: SEO and AI crawler checks, Open Graph and X card values against the standards, tracking (GA4, Tag Manager, Search Console) and platform detection, PageSpeed, axe accessibility, alt text review, and the Gemini visual check.
- `crawl`: sitemap and robots.txt reading, same site link rules, and the bulk scan queue.
- `reports`: CSV and JSON export, PDF export, the scan progress bar, and row selection with a bulk action bar.
- `trello`, `drive`: Trello client and the Google Drive Apps Script client (with `apps-script/Code.gs`).
- `projects`: connects a scan to a dashboard project: picker, banners, saving files to Drive. Seekr and Supertool call the dashboard's API on the same domain, so they need no Drive or Trello keys. Drive folders for scans are set in `packages/dashboard-kit/src/drive-folders.js`.
- `seekr-kit`, `supertool-kit`, `dashboard-kit`: each app's settings screens and what they need. The app and the home app's settings page both show them, so there is one copy.

## Run locally

```bash
pnpm install
cp .env.example apps/web/.env.local   # then fill in OVERSEER_PASSWORD (and POSTGRES_URL if you have one)
# copy the same OVERSEER_PASSWORD / AUTH_SECRET into apps/seekr, apps/dashboard, apps/supertool .env.local
pnpm dev
```

Open http://localhost:3000. The zones run on ports 3001 to 3003 and the home app forwards to them.

## Deploy on Vercel (Hobby)

Create one Vercel project per app from this repo, each with its **Root Directory** set to the app folder
(`apps/web`, `apps/seekr`, `apps/dashboard`, `apps/supertool`). Vercel detects pnpm and Turborepo.

Hobby allows 100 deployments a day over all four projects, and one push can use four. So branches named
`claude/...` get no preview deployment: each app's `vercel.json` turns them off. Merges to `main` still deploy.

Environment variables:

- Every project: `OVERSEER_PASSWORD` (the team password) and `AUTH_SECRET` (any long random string). Use the same values everywhere.
- Home app: `SEEKR_URL`, `DASHBOARD_URL`, `SUPERTOOL_URL`, each zone's own Vercel address.
- Home app, Seekr and Supertool: connect the one Supabase project under Storage, which adds `POSTGRES_URL`.
- Zones, optional: `OVERSEER_URL`, the home app's address, so opening a zone's own address sends you to the right login page. The dashboard also uses it for links in alerts.
- Dashboard, optional: `CRON_SECRET` (16 or more random letters and numbers), for the scheduled Google Chat alerts check.

Open the suite through the home app's address. The zones' own addresses always ask for a login, because the
session cookie belongs to the home domain.

## Design help with Impeccable

[Impeccable](https://github.com/pbakaus/impeccable) is a design skill for Claude Code, kept in
`.claude/skills/impeccable` (version 4.13.22, Apache 2.0). In a Claude Code session on this repo, type:

- `/impeccable critique the settings page` for a design review with a score.
- `/impeccable audit apps/supertool` for accessibility, speed and small screen problems.
- `/impeccable polish the audits list` for a careful final pass that edits the code.

It reads `PRODUCT.md` (what Overseer is) and `DESIGN.md` (how it looks). The owner's own designs always
win over its suggestions; `CLAUDE.md` has that rule. The automatic check on every edit, usage reporting
and update checks are switched off in `.claude/settings.json` and `.impeccable/config.json`.

To update it, replace the folder with `.claude/skills/impeccable` from a newer `skill-v` release tag, and
copy that release's `LICENSE` and `NOTICE.md` into it.

## Keep Supabase awake

`.github/workflows/keep-awake.yml` calls the home app's `/api/health` twice a week so Supabase Free never pauses.
Set the repository variable `OVERSEER_URL` to the home app's address to turn it on.
