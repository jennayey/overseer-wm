# Seekr

Paste a URL, get a QA report. Seekr opens the site in a real headless Chrome, scans one page or crawls up to 200 pages, and reports what's wrong.

## What it checks (MVP)

| Check | What it catches |
| --- | --- |
| Dead links and buttons | `<a>` with no href, `href="#"`, `javascript:void(0)`, and buttons that do nothing when clicked (each one is actually clicked to confirm) |
| Broken links | Internal and external links that return 4xx or 5xx or don't respond |
| Broken anchors | `#section` links where the target id doesn't exist, on the same page or another scanned page |
| Broken images and files | Images, CSS, JS and fonts that fail to load |
| Typos | English spelling in visible text, alt text, titles and placeholders (CSpell) |
| Color consistency | Near-duplicate text and background colors (for example `#333333` vs `#343434`) |
| Font consistency | Rarely used font families, too many families or sizes |
| Spacing consistency | Margins, paddings and gaps that aren't on a 4px grid |
| Accessibility | WCAG 2.1 A and AA rules via axe-core |
| SEO and meta | Title, meta description, H1, viewport, canonical, Open Graph, noindex |
| Console errors | JavaScript errors, console errors, insecure http resources on https pages |

Issues are merged across pages (a broken footer link is one issue on 40 pages, not 40 issues) and scored out of 100.

## How it works

- `src/app/api/scan-page` scans one page per request: loads it in Chromium, runs every page check, and returns findings plus the links it found.
- `src/app/api/check-links` checks up to 40 link URLs per request.
- The browser (`src/lib/use-scan.ts`) runs the crawl: it queues pages, calls `scan-page` 3 at a time, then checks links in batches, then builds the report (`src/lib/analyze.ts`).

Splitting the work into one short request per page keeps every call well under Vercel's function time limit (300s on Hobby, 800s on Pro).

Recent scans are saved in your browser (localStorage) until shared team history is added.

## Run locally

Requires Node.js 22 and Google Chrome or Chromium installed.

```bash
npm install
CHROME_PATH="/path/to/chrome" npm run dev
```

Then open http://localhost:3000. If `CHROME_PATH` is not set, Seekr uses your installed Google Chrome.

On macOS the path is usually `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`.

To scan sites on `localhost` while developing, set `SEEKR_ALLOW_PRIVATE=1`. Private and local addresses are blocked by default so a hosted Seekr can't be used to probe internal networks.

## Deploy to Vercel

Import the repo in Vercel; no settings are required. On Vercel, Seekr uses [`@sparticuz/chromium`](https://github.com/Sparticuz/chromium) instead of a local Chrome.

## Known limits

- Sites behind bot protection (Cloudflare challenges and similar) may show a challenge page instead of the real site.
- Some sites block automated link checks; those links are marked unverified instead of broken (HTTP 401, 403, 429, 999).
- The dead button check clicks each button and waits half a second. A button whose action is slower than that can be reported by mistake.
