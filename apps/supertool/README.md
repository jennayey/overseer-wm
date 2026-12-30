# Supertool

Audits a website, scores it out of 20, and turns the audit into a proposal. Also makes website and paid ads proposals from scratch.

- **Audits** run in the browser tab, one website at a time, through short API calls (`/api/scan/*`), so they fit Vercel's 300 second limit. Stopping or closing the tab leaves the rest in the queue.
- **Data** is in Postgres, schema `supertool` (`packages/db`). Screenshots are deleted after 3 days, or sooner past 100 MB. Page HTML and MHTML are made on request and never stored. "Download project" visits every page again and builds the zip in the browser (`lib/audit/project-download.ts`), with the same folders as the original Supertool.
- **Keys**: Gemini and PageSpeed keys come from Overseer settings. Without a Gemini key the visual checks and AI writing are off.
- **Proposals** print to PDF on the server. Text defaults for paid ads and the paid Mont font live in the database, not in this public repository. Without them, neutral text and Inter are used.
- **Import** (`/supertool/import`, linked from the Checklist tab in Settings) loads a data file made from the original Supertool. It only adds what is missing.

## Setup

`POSTGRES_URL` (Supabase integration), `OVERSEER_PASSWORD`, `AUTH_SECRET`, `OVERSEER_URL`. Tables are created on first use.

Locally, set `CHROME_PATH` to a Chrome binary, and `OVERSEER_ALLOW_PRIVATE=1` to scan sites on your own computer.
