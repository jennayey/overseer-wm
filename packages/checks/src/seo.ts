import type { CheckFinding, PageMeta } from "./types.ts"

/**
 * Deep SEO checks shared by Seekr and Supertool. Merges Seekr's page checks with
 * Supertool's deep SEO (title quality, schema, robots, sitemap, AI crawlers, llms.txt).
 */

const seo = (rule: string, title: string, message: string, severity: CheckFinding["severity"], fix: string, selector?: string): CheckFinding => ({
  rule,
  title,
  category: "seo",
  severity,
  message,
  fix,
  ...(selector ? { selector } : {}),
})

const GENERIC_TITLES = new Set(["home", "homepage", "untitled", "index", "page", "new page", "webflow", "my site", "website"])

export function seoPageChecks(p: PageMeta): CheckFinding[] {
  const out: CheckFinding[] = []
  const title = p.title.trim()
  const desc = (p.meta["description"] ?? "").trim()
  const hasDesc = Object.hasOwn(p.meta, "description") && desc.length > 0

  if (!title) {
    out.push(seo("seo-title-missing", "Page title is missing", "The page has no <title>.", "critical", "Add a unique, descriptive <title>."))
  } else if (GENERIC_TITLES.has(title.toLowerCase())) {
    out.push(seo("seo-title-generic", "Page title is generic", `The title is just "${title}".`, "warning", "Write a title that names the page and the business, such as \"Services | Acme Dental\"."))
  } else if (title.length < 15) {
    out.push(seo("seo-title-short", "Page title is very short", `Title is ${title.length} characters: "${title}".`, "info", "Aim for 30 to 60 characters that describe the page."))
  } else if (title.length > 60) {
    out.push(seo("seo-title-long", "Page title is too long", `Title is ${title.length} characters; search results cut it off around 60.`, "info", "Shorten the title to 60 characters or less."))
  }

  if (!hasDesc) {
    out.push(seo("seo-description-missing", "Meta description is missing", 'No <meta name="description"> found.', "critical", "Add a 120 to 160 character summary of the page."))
  } else if (desc.length < 50) {
    out.push(seo("seo-description-short", "Meta description is very short", `Description is ${desc.length} characters.`, "info", "Aim for 120 to 160 characters."))
  } else if (desc.length > 170) {
    out.push(seo("seo-description-long", "Meta description is too long", `Description is ${desc.length} characters.`, "info", "Keep it under about 160 characters."))
  }

  if (p.h1.length === 0) {
    out.push(seo("seo-h1-missing", "Page has no H1 heading", "No <h1> found on the page.", "warning", "Add one <h1> that describes the page."))
  } else if (p.h1.length > 1) {
    out.push(seo("seo-h1-multiple", "Page has more than one H1", `Found ${p.h1.length} <h1> headings: ${p.h1.map((h) => `"${h.text}"`).join(", ")}.`, "info", "Use one <h1> and turn the rest into <h2>.", p.h1[1]?.selector))
  }

  if (!Object.hasOwn(p.meta, "viewport")) {
    out.push(seo("seo-viewport-missing", "Mobile viewport tag is missing", 'No <meta name="viewport"> found, so phones will show the desktop layout zoomed out.', "warning", 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.'))
  }
  if (!p.lang.trim()) {
    out.push(seo("seo-lang-missing", "Page language is not set", "The <html> tag has no lang attribute.", "warning", 'Add lang="en" (or the right language) to the <html> tag.'))
  }

  if (p.canonical === null) {
    out.push(seo("seo-canonical-missing", "Canonical URL is missing", 'No <link rel="canonical"> found.', "info", "Add a canonical link to avoid duplicate content in search."))
  } else {
    try {
      const c = new URL(p.canonical, p.url)
      const here = new URL(p.url)
      const norm = (u: URL) => `${u.hostname.replace(/^www\./, "")}${u.pathname.replace(/\/+$/, "") || "/"}`
      if (norm(c) !== norm(here)) {
        out.push(seo("seo-canonical-other", "Canonical points to another page", `Canonical is ${c.href}, so search engines may index that page instead of this one.`, "warning", "Point the canonical at this page's own URL, unless this page is a duplicate on purpose."))
      }
      if (here.protocol === "https:" && c.protocol === "http:") {
        out.push(seo("seo-canonical-http", "Canonical uses http", `Canonical is ${c.href} on an https page.`, "warning", "Use the https URL in the canonical link."))
      }
    } catch {
      out.push(seo("seo-canonical-invalid", "Canonical URL is not valid", `Canonical href is "${p.canonical}".`, "warning", "Use a full, valid URL."))
    }
  }

  const robots = p.meta["robots"] ?? ""
  if (/noindex/i.test(robots)) {
    out.push(seo("seo-noindex", "Page is hidden from search engines", `robots meta is "${robots}".`, "warning", "Remove noindex if this page should appear in search."))
  }

  if (!p.jsonLdTypes.length) {
    out.push(seo("seo-schema-missing", "No structured data", "No JSON-LD schema found on the page.", "info", "Add schema.org JSON-LD, such as Organization or LocalBusiness on the home page."))
  }
  return out
}

// ---------- site level: robots.txt, sitemap, llms.txt, AI crawlers ----------

export const AI_BOTS = [
  "GPTBot", "OAI-SearchBot", "ChatGPT-User", "ClaudeBot", "anthropic-ai",
  "Claude-Web", "Google-Extended", "CCBot", "PerplexityBot",
  "Applebot-Extended", "Bytespider", "Amazonbot", "Meta-ExternalAgent", "cohere-ai",
]

/** schema.org types answer engines use well. */
export const AEO_TYPES = ["FAQPage", "QAPage", "HowTo", "Article", "NewsArticle", "BlogPosting"]

interface RobotsGroup {
  agents: string[]
  allow: string[]
  disallow: string[]
}

export function parseRobots(text: string): RobotsGroup[] {
  const groups: (RobotsGroup & { closed: boolean })[] = []
  let cur: (RobotsGroup & { closed: boolean }) | null = null
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim()
    if (!line) continue
    const m = line.match(/^([a-z-]+)\s*:\s*(.*)$/i)
    if (!m) continue
    const field = m[1].toLowerCase()
    const val = m[2].trim()
    if (field === "user-agent") {
      if (cur && cur.closed) cur = null
      if (!cur) {
        cur = { agents: [], allow: [], disallow: [], closed: false }
        groups.push(cur)
      }
      cur.agents.push(val)
    } else if (cur) {
      cur.closed = true
      if (field === "disallow") cur.disallow.push(val)
      else if (field === "allow") cur.allow.push(val)
    }
  }
  return groups
}

type Access = "blocked" | "partial" | "allowed"

export function aiCrawlerReport(robotsText: string | null): { blocked: string[]; everyone: Access | null } {
  if (!robotsText) return { blocked: [], everyone: null }
  const groups = parseRobots(robotsText)
  const statusOf = (g?: RobotsGroup): Access | null => {
    if (!g) return null
    if (g.disallow.includes("/")) return "blocked"
    if (g.disallow.filter(Boolean).length) return "partial"
    return "allowed"
  }
  const star = groups.find((g) => g.agents.includes("*"))
  const blocked: string[] = []
  for (const bot of AI_BOTS) {
    const g = groups.find((gr) => gr.agents.some((a) => a.toLowerCase() === bot.toLowerCase()))
    const s = statusOf(g) ?? statusOf(star)
    if (s === "blocked" || s === "partial") blocked.push(`${bot} (${s})`)
  }
  return { blocked, everyone: statusOf(star) }
}

export interface SiteFiles {
  /** robots.txt text, or null when the site has none. */
  robotsTxt: string | null
  sitemapFound: boolean
  llmsFound: boolean
}

export function seoSiteChecks(site: SiteFiles, schemaTypes: string[] = []): CheckFinding[] {
  const out: CheckFinding[] = []
  if (site.robotsTxt === null) {
    out.push(seo("seo-robots-missing", "robots.txt is missing", "The site has no /robots.txt.", "warning", "Add a robots.txt that allows search engines and lists the sitemap."))
  } else {
    const ai = aiCrawlerReport(site.robotsTxt)
    if (ai.everyone === "blocked") {
      out.push(seo("seo-robots-blocks-all", "robots.txt blocks every crawler", 'robots.txt has "Disallow: /" for all user agents, so search engines cannot crawl the site.', "critical", "Remove the Disallow: / rule before launch."))
    } else if (ai.blocked.length) {
      out.push(seo("seo-ai-crawlers-blocked", "AI crawlers are blocked", `robots.txt restricts: ${ai.blocked.join(", ")}.`, "info", "Allow these bots if the client wants to appear in AI answers (ChatGPT, Claude, Perplexity, Google AI)."))
    }
  }
  if (!site.sitemapFound) {
    out.push(seo("seo-sitemap-missing", "sitemap.xml is missing", "No sitemap was found at /sitemap.xml or in robots.txt.", "warning", "Publish a sitemap.xml (Webflow: Site settings > SEO > Auto-generate sitemap)."))
  }
  if (!site.llmsFound) {
    out.push(seo("seo-llms-missing", "llms.txt is missing", "The site has no /llms.txt for AI assistants.", "info", "Optional: add an llms.txt that summarizes the site for AI tools."))
  }
  if (schemaTypes.length && !schemaTypes.some((t) => AEO_TYPES.includes(t))) {
    out.push(seo("seo-aeo-schema-missing", "No answer-friendly schema", `Schema found (${schemaTypes.join(", ")}), but no FAQ, HowTo or Article schema.`, "info", "Add FAQPage or Article schema where it fits, so answer engines can quote the site."))
  }
  return out
}
