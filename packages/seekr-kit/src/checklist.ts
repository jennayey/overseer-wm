/**
 * Seekr's team checklist: which checks run. One list for the whole team, every check on by
 * default (team decision). Saved in seekr.settings under "checklist" as the ids turned off.
 */

export interface CheckGroup {
  id: string
  label: string
  description: string
  /** Rule ids, or prefixes ending in "*". */
  rules: string[]
}

export const CHECK_GROUPS: CheckGroup[] = [
  { id: "dead-links", label: "Dead links and buttons", description: "Links with no destination and buttons that do nothing when clicked.", rules: ["dead-button", "link-no-href", "link-empty-href", "invalid-href"] },
  { id: "broken-links", label: "Broken links", description: "Links and pages that return an error.", rules: ["broken-link", "page-http-error"] },
  { id: "anchors", label: "Anchor links", description: "In-page links whose #target is missing.", rules: ["broken-anchor"] },
  { id: "images", label: "Broken images and files", description: "Images, scripts, styles and fonts that fail to load.", rules: ["broken-image", "broken-asset"] },
  { id: "errors", label: "Console errors", description: "JavaScript errors, console errors and insecure http resources.", rules: ["js-error", "console-error", "mixed-content"] },
  { id: "spelling", label: "Spelling", description: "Typos and odd capitalization, using the team word list.", rules: ["typo", "typo-case"] },
  { id: "style", label: "Style consistency", description: "Too many fonts, sizes or colors, and spacing off the scale.", rules: ["style-*"] },
  { id: "accessibility", label: "Accessibility (axe)", description: "WCAG 2.1 A and AA checks, including missing alt text.", rules: ["a11y-*"] },
  { id: "alt-text", label: "Alt text review", description: "Alt text that is a file name, a single word like \"image\", or too long.", rules: ["alt-text-poor"] },
  { id: "seo", label: "SEO", description: "Title, meta description, H1, viewport, language, canonical, noindex, schema.", rules: ["seo-title-*", "seo-description-*", "seo-h1-*", "seo-viewport-*", "seo-lang-*", "seo-canonical-*", "seo-noindex", "seo-schema-*"] },
  { id: "site-files", label: "robots.txt, sitemap and llms.txt", description: "Site files search engines and AI tools read, plus AI crawler rules.", rules: ["seo-robots-*", "seo-sitemap-*", "seo-llms-*", "seo-ai-*", "seo-aeo-*"] },
  { id: "og", label: "Social sharing (OG and X cards)", description: "Each Open Graph and X card value against the published standards.", rules: ["og-*"] },
  { id: "tracking", label: "Tracking (GA4, Search Console)", description: "Flags a missing GA4 tag or Search Console verification.", rules: ["tracking-*"] },
  { id: "pagespeed", label: "PageSpeed", description: "Google PageSpeed scores for the first page (mobile and desktop).", rules: ["psi-*"] },
  { id: "vision", label: "Gemini visual checks", description: "Gemini looks at the first page's screenshot for layout, text, placeholder and image problems. Needs a Gemini key in Dashboard settings.", rules: ["vision-*"] },
]

/** Rules that always show, because they explain why a scan has no other results. */
const ALWAYS = new Set(["page-load-failed", "site-blocked"])

function matches(rule: string, pattern: string) {
  return pattern.endsWith("*") ? rule.startsWith(pattern.slice(0, -1)) : rule === pattern
}

export function groupOf(rule: string): CheckGroup | undefined {
  return CHECK_GROUPS.find((g) => g.rules.some((p) => matches(rule, p)))
}

export function isRuleEnabled(rule: string, disabled: string[] | undefined): boolean {
  if (!disabled?.length || ALWAYS.has(rule)) return true
  const g = groupOf(rule)
  return !g || !disabled.includes(g.id)
}

export function normalizeDisabled(value: unknown): string[] {
  const ids = new Set(CHECK_GROUPS.map((g) => g.id))
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && ids.has(v)) : []
}

/** What a new scan does unless someone changes it for that one scan. Shared by the whole team. */
export interface ScanDefaults {
  /** Check group ids turned off. */
  disabled: string[]
  mode: "single" | "crawl"
  /** Most pages to read when crawling. */
  maxPages: number
}

export function normalizeMaxPages(value: unknown): number {
  const n = Math.round(Number(value))
  return n >= 1 ? Math.min(n, 200) : 50
}

/** Accepts saved values too, including ones from before the mode was saved here. */
export function normalizeDefaults(value: unknown): ScanDefaults {
  const v = (value && typeof value === "object" ? value : {}) as Record<string, unknown>
  return { disabled: normalizeDisabled(v.disabled), mode: v.mode === "crawl" ? "crawl" : "single", maxPages: normalizeMaxPages(v.maxPages ?? 50) }
}
