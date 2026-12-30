import type { CheckFinding } from "./types.ts"

/**
 * Plain words for the report PDFs of Seekr and Supertool, which people without a technical
 * background read. The screens keep the exact names and details.
 */

/** The AI's own sentences, with its design terms swapped for everyday words. */
export function plainWords(text: string): string {
  const swaps: [RegExp, string][] = [
    [/\babove the fold\b/gi, "before scrolling"],
    [/\b(call[- ]to[- ]action|CTA)( button)?s\b/gi, "buttons"],
    [/\b(call[- ]to[- ]action|CTA)( button)?\b/gi, "button"],
    [/\bhero (section|area|overlay|banner)\b/gi, "top section"],
    [/\bhero\b/gi, "top"],
    [/\bvalue proposition\b/gi, "message about what is offered"],
    [/\btap targets?\b/gi, "buttons"],
    [/\btap-to-call\b/gi, "tap to call"],
    [/\bsticky\b/gi, "always visible"],
    [/\btypography\b/gi, "lettering"],
    [/\bviewport\b/gi, "screen"],
    [/\bfooter\b/gi, "bottom of the page"],
  ]
  return swaps.reduce((t, [re, to]) => t.replace(re, to), text).trim()
}

/** Problem and fix for each rule, in plain words. */
export const PLAIN_FINDINGS: Record<string, [problem: string, fix: string]> = {
  "seo-title-missing": ["The page has no title", "Add a title. Google and browser tabs show it."],
  "seo-title-generic": ["The page title says too little", "Name the page and the business, like \"Services | Acme Dental\"."],
  "seo-title-short": ["The page title is very short", "Use 30 to 60 characters."],
  "seo-title-long": ["The page title is too long for Google", "Use 60 characters or less."],
  "seo-description-missing": ["No summary for Google", "Write one or two sentences about the page. Google shows them under the title."],
  "seo-description-short": ["The summary for Google is very short", "Use 120 to 160 characters."],
  "seo-description-long": ["The summary for Google is too long", "Use 160 characters or less."],
  "seo-h1-missing": ["The page has no main heading", "Add one main heading that says what the page is about."],
  "seo-h1-multiple": ["The page has more than one main heading", "Keep one, and make the others smaller headings."],
  "seo-viewport-missing": ["The page is not set up for phones", "Ask a web developer to add the phone screen setting (viewport)."],
  "seo-lang-missing": ["The page does not say which language it is in", "Set the language in the site's settings."],
  "seo-canonical-missing": ["The page does not name its main address", "Set it (the canonical link), so Google does not see copies."],
  "seo-canonical-other": ["The page tells Google to show a different page", "Point the main address (canonical link) to the page itself, unless it is a copy."],
  "seo-canonical-http": ["The page's main address is not the secure one", "Change it (the canonical link) to start with https."],
  "seo-canonical-invalid": ["The page's main address does not work", "Correct the canonical link."],
  "seo-noindex": ["The page is hidden from Google", "Turn this off (the noindex setting) if people should find the page."],
  "seo-schema-missing": ["No business details for search engines", "Add hidden labels (schema) that say what the business is and where."],
  "alt-text-poor": ["Picture descriptions do not help", "Say what each picture shows in one short sentence. Blind visitors hear it read aloud."],
  "a11y-image-alt": ["Pictures have no description", "Say what each picture shows in one short sentence. Blind visitors hear it read aloud."],
  "a11y-color-contrast": ["Some text is hard to read", "Use a darker or lighter color, so the text stands out from its background."],
  "a11y-link-name": ["Some links have no name", "Give each link words that say where it goes, also when it is only an icon."],
  "a11y-button-name": ["Some buttons have no name", "Give each button words that say what it does, also when it is only an icon."],
  "a11y-label": ["Some form boxes have no label", "Say next to each box what to fill in."],
  "a11y-select-name": ["Some drop-down lists have no label", "Say next to each list what to choose."],
  "a11y-frame-title": ["Embedded content has no name", "Give each map, video or form a short title."],
  "a11y-html-has-lang": ["The page does not say which language it is in", "Set the language in the site's settings."],
  "a11y-meta-viewport": ["Visitors cannot zoom in on a phone", "Allow zooming, so people can make the text bigger."],
  "a11y-link-in-text-block": ["Some links look like normal text", "Underline them, or make them clearly different."],
  "a11y-list": ["Some lists are built the wrong way", "Ask a web developer to correct them, so they are read aloud properly."],
  "a11y-listitem": ["Some lists are built the wrong way", "Ask a web developer to correct them, so they are read aloud properly."],
  "a11y-target-size": ["Some buttons or links are too small to tap", "Make them bigger, or leave more space around them."],
  "og-missing": ["Shared links look bare", "Add a title, text and picture (1200 x 630) for when someone shares the page on social media."],
  "og-weak": ["Shared links could look better", "Improve the title, text or picture that social media shows."],
  "tracking-ga4-missing": ["No visitor counting", "Add Google Analytics, the free tool that shows how many people visit and what they do."],
  "tracking-ga4-via-gtm": ["Visitor counting could not be confirmed", "Check in Google Tag Manager that Google Analytics runs on every page."],
  "tracking-gsc-missing": ["Not clearly linked to Google Search Console", "Connect this free Google tool. It shows how the site does in search. Skip this if it is already connected."],
  "tracking-ua-legacy": ["An old Google Analytics code is still there", "Remove it. It stopped working in 2023."],
  "seo-aeo-schema-missing": ["Nothing marked up for AI answers", "Add hidden labels (schema) for questions and answers, so AI tools can quote the site."],
  "seo-robots-missing": ["No robots.txt file", "Add this small file. It tells search engines what they may read."],
  "seo-robots-blocks-all": ["The whole site is hidden from search engines", "Change the robots.txt file, which now tells search engines to stay away."],
  "seo-ai-crawlers-blocked": ["Some AI tools cannot read the site", "Allow them in the robots.txt file if the site should show up in tools like ChatGPT."],
  "seo-sitemap-missing": ["No sitemap", "Add this list of all pages. It helps Google find them."],
  "seo-llms-missing": ["No guide for AI tools (llms.txt)", "Optional: add this small file, which tells AI tools what the site is about."],
  "psi-slow": ["The site opens slowly", "Make pictures smaller and remove code that is not used. Google scores speed out of 100."],
  "broken-link": ["Links that do not work", "Correct the address, or remove the link."],
  "page-http-error": ["Pages that show an error", "Repair the page, or send visitors to another one."],
  "page-load-failed": ["Pages that did not open", "Check that the address is right and the site is online."],
  "site-blocked": ["The site did not let our scan in", "Allow the scan in the site's security settings, then scan again."],
  "broken-anchor": ["Links that should jump to a part of a page, but do not", "Connect each link to the right section."],
  "invalid-href": ["Links with a wrongly written address", "Correct the address."],
  "link-no-href": ["Links that go nowhere", "Add the page each link should open."],
  "link-empty-href": ["Links that go nowhere", "Add the page each link should open."],
  "dead-button": ["Buttons that do nothing", "Give each button an action, or remove it."],
  "broken-image": ["Pictures that do not show", "Upload the picture again, or correct its address."],
  "broken-asset": ["Files that do not load", "Ask a web developer to put the files back, or remove them from the page."],
  "js-error": ["Errors in the page's code", "Something may not work. Send these messages to a web developer."],
  "console-error": ["Errors in the page's code", "Something may not work. Send these messages to a web developer."],
  "mixed-content": ["Files loaded in an insecure way", "Change each address to start with https."],
  typo: ["Possible spelling mistakes", "Correct the word, or ignore it if it is a name."],
  "typo-case": ["Odd capital letters", "Correct the word, or ignore it if it is written this way on purpose."],
  "style-near-duplicate-text-color": ["Text colors that are almost the same", "Use one of the two everywhere."],
  "style-near-duplicate-background-color": ["Background colors that are almost the same", "Use one of the two everywhere."],
  "style-many-text-colors": ["Too many text colors", "Choose a few colors and use only those."],
  "style-rare-font": ["Fonts used only a few times", "Use one of the site's main fonts instead."],
  "style-many-fonts": ["Too many fonts", "Most sites need one or two."],
  "style-many-font-sizes": ["Too many text sizes", "Choose a few sizes and use only those."],
  "style-off-scale-spacing": ["Uneven spacing", "Use the same few distances between items everywhere."],
}

export function plainFinding(f: Pick<CheckFinding, "rule" | "title" | "fix">): [problem: string, fix: string] {
  return PLAIN_FINDINGS[f.rule] ?? [f.title, f.rule.startsWith("a11y-") ? "This makes the page harder to use for people with disabilities. Ask a web developer to fix it." : (f.fix ?? "")]
}

/** Path of a page, readable also when it holds other alphabets. */
export function pathOf(url: string): string {
  const u = new URL(url)
  const path = `${u.pathname}${u.search}`
  try {
    return decodeURI(path)
  } catch {
    return path
  }
}

/** The first pages by path, then how many more there are. */
export function pageNames(pages: string[], most = 3): string[] {
  const names = pages.slice(0, most).map((p) => (pathOf(p) === "/" ? "Home page" : pathOf(p)))
  return pages.length > most ? [...names, `and ${pages.length - most} more`] : names
}

export function plainStatus(p: { status: number | null; error?: string }): string {
  if (p.error) return "Did not open"
  if (p.status === null) return "Not known"
  if (p.status < 400) return "Works"
  if (p.status === 404 || p.status === 410) return "Not found"
  if (p.status === 401 || p.status === 403 || p.status === 429) return "Blocked"
  return "Error"
}

export const PAGES_NOTE = "\"Works\" means the page opened normally. \"Not found\" means the page is missing. \"Blocked\" means the site did not let our scan in."

/** Rows for the list of pages: title, address and result. */
export function pageRows(pages: { url: string; title?: string | null; status: number | null; error?: string }[]): string[][] {
  return pages.map((p) => [p.title || "No title", pathOf(p.url), plainStatus(p)])
}
