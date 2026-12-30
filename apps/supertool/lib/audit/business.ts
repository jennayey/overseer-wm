import type { CheckResult } from "@overseer/supertool-kit/proposals/types.ts"
import type { PageSeo, SocialProfiles } from "./types.ts"

/** Supertool's business checks on one page's HTML. Moved from the original Supertool. */

const SOCIAL: { id: string; host: RegExp; notProfile?: RegExp }[] = [
  { id: "facebook", host: /(^|\.)(facebook\.com|fb\.com|fb\.me)$/, notProfile: /^\/(sharer|share|dialog|plugins|tr|login|help|policies|privacy|legal)(\/|\.php|$)/i },
  { id: "instagram", host: /(^|\.)(instagram\.com|instagr\.am)$/, notProfile: /^\/(explore|accounts|about|legal|developer)(\/|$)/i },
  { id: "x", host: /(^|\.)(twitter\.com|x\.com)$/, notProfile: /^\/(intent|share|home|i|login|search|hashtag)(\/|$)/i },
  { id: "linkedin", host: /(^|\.)linkedin\.com$/, notProfile: /^\/(sharing|shareArticle|cws|login|legal|help)(\/|$)/i },
  { id: "youtube", host: /(^|\.)youtube\.com$/, notProfile: /^\/(watch|embed|playlist|results|shorts|iframe_api|redirect)(\/|$)/i },
  { id: "tiktok", host: /(^|\.)tiktok\.com$/ },
  { id: "pinterest", host: /(^|\.)pinterest\.[a-z.]+$/ },
  { id: "threads", host: /(^|\.)threads\.(net|com)$/ },
  { id: "yelp", host: /(^|\.)yelp\.com$/ },
]
const SHARE = /sharer|share\.php|[?&]share=|intent\/(tweet|post)|\/share[/?]|sharing\/share-offsite|shareArticle|\/dialog\/|\/plugins\/|facebook\.com\/tr[/?]/i

/** Profile links from real links and schema.org "sameAs". Share buttons and bare home pages don't count. */
export function socialProfiles(html: string): Record<string, string> {
  const urls = [...html.matchAll(/<a\b[^>]*?\bhref\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1])
  for (const m of html.matchAll(/"sameAs"\s*:\s*(\[[^\]]*\]|"[^"]*")/gi)) for (const u of m[1].matchAll(/"(https?:[^"]+)"/g)) urls.push(u[1].replace(/\\\//g, "/"))
  const found: Record<string, string> = {}
  for (const raw of urls) {
    const href = raw.replace(/&amp;/g, "&").trim()
    if (!/^(https?:)?\/\//i.test(href) || SHARE.test(href)) continue
    let u: URL
    try {
      u = new URL(href.startsWith("//") ? `https:${href}` : href)
    } catch {
      continue
    }
    const p = SOCIAL.find((s) => s.host.test(u.hostname.toLowerCase()))
    if (!p || found[p.id]) continue
    if (u.pathname === "/" && !/^(fb\.me|instagr\.am)$/.test(u.hostname)) continue
    if (p.notProfile?.test(u.pathname)) continue
    found[p.id] = u.href
  }
  return found
}

export function socialCheck(pages: SocialProfiles[]): CheckResult {
  const urls: Record<string, string> = {}
  for (const p of pages) for (const [id, url] of Object.entries(p.profiles)) urls[id] ??= url
  const platforms = Object.keys(urls)
  const base = { label: "Social Media Links", platforms, urls }
  const n = `${pages.length} page${pages.length === 1 ? "" : "s"} scanned`
  if (platforms.length) return { ...base, pass: true, detail: `Found links to: ${platforms.join(", ")} (${n})` }
  if (!pages.length || pages.every((p) => p.blocked)) return { ...base, pass: null, detail: "Could not check social links because the site blocked the scan." }
  return { ...base, pass: false, detail: `No social profile links found (${n})` }
}

/** Booking tools by the address they load from or link to. */
const BOOKING_TOOLS =
  /calendly\.com|acuityscheduling|squareup\.com\/appointments|square\.site\/book|booksy\.com|vagaro\.com|zocdoc\.com|healthgrades\.com|opencare\.com|localmed\.com|nexhealth|patientpop|getweave|weaveconnect|dentrix|solutionreach|demandforce|setmore\.com|simplybook|mindbodyonline|janeapp\.com|fresha\.com|opentable\.com|resy\.com|leadconnectorhq\.com\/widget\/booking/i
const BOOKING_WORDS = /\bbook(ing)?\b.{0,25}\bonline\b|\bonline\b.{0,15}\b(booking|scheduling|appointments?)\b|\b(schedule|book|request)\b.{0,25}\bappointments?\b|\bbook (now|a (visit|table|call|consultation))\b/i

/** Text a visitor can read. Scripts and styles are full of words that look like matches. */
export function visibleText(html: string): string {
  return html
    .replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&copy;|&#169;/gi, "©")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
}

const US_STATE = /\b[A-Z][a-z]+(?:\s[A-Z][a-z]+)*,?\s*(?:A[KLRZ]|C[AOT]|DE|FL|GA|HI|I[ADLN]|K[SY]|LA|M[ADEINOST]|N[CDEHJMVY]|O[HKR]|PA|RI|S[CD]|T[NX]|UT|V[AT]|W[AIVY])\b/

export function codeChecks(input: { url: string; html: string; requested: string[]; seo: PageSeo; now?: Date }): Record<string, CheckResult> {
  const { html, seo } = input
  const text = visibleText(html)
  const year = (input.now ?? new Date()).getFullYear()
  const checks: Record<string, CheckResult> = {}

  const https = /^https:/i.test(input.url)
  checks.ssl = { label: "SSL Certificate", pass: https, detail: https ? "Site uses HTTPS" : "No SSL certificate detected" }

  // "© 2012-2026" counts as 2026.
  const c = text.match(/(?:©|\bcopyright\b)[^\d]{0,20}(\d{4})(?:\s*[-\u2013]\s*(\d{4}))?/i)
  const shown = c ? Number(c[2] ?? c[1]) : null
  checks.copyrightYear = shown
    ? { label: "Copyright Year", pass: shown >= year - 1, detail: `Copyright shows ${shown}${shown >= year - 1 ? "" : ", which is outdated"}` }
    : { label: "Copyright Year", pass: null, detail: "No copyright year found on page" }

  const privacy = /privacy.?(policy|notice|practices)/i.test(html)
  checks.privacyPolicy = { label: "Privacy Policy", pass: privacy, detail: privacy ? "Privacy policy link found" : "No privacy policy link detected" }

  const form = [...html.matchAll(/<form\b[\s\S]*?<\/form>/gi)].some((m) => /<textarea|<input[^>]*(email|phone|tel|name|message)/i.test(m[0]) && !/type=["']?search/i.test(m[0]))
  const embedded = /(jotform|typeform|wufoo|hsforms|cognitoforms|formstack|leadconnectorhq\.com\/widget\/form)/i.test(html + input.requested.join("\n"))
  checks.contactForm = { label: "Contact Form", pass: form || embedded, detail: form || embedded ? "Contact form detected" : "No contact form found on page" }

  const links = [...html.matchAll(/\b(?:href|src|action|data-url)\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1])
  const booking = BOOKING_TOOLS.test([...links, ...input.requested].join("\n")) || BOOKING_WORDS.test(text)
  checks.onlineBooking = {
    label: "Online Booking",
    pass: booking,
    detail: booking ? "Online booking or scheduling detected" : "No online booking system found. Visitors can only call or use a basic contact form.",
  }

  const reviews = /\b(reviews?|testimonials?|ratings?)\b|\bstars?\s*\(|what our (patients|clients|customers) say/i.test(text.replace(/\b(write|leave)\b.{0,12}\breview\b|\breview us\b/gi, " "))
  checks.reviewsOnSite = { label: "Reviews on Site", pass: reviews, detail: reviews ? "Reviews or testimonials section detected" : "No reviews or testimonials visible on the site" }

  const isHome = seo.title.trim().toLowerCase() === "home"
  const problems = [
    seo.title.length < 15 && !isHome ? "Title is too short or generic" : "",
    isHome ? 'Title just says "Home"' : "",
    seo.description.length < 50 ? "Meta description is missing or too short" : "",
    US_STATE.test(`${seo.description} ${seo.title}`) ? "" : "No city or state in the title or description",
  ].filter(Boolean)
  checks.metaQuality = {
    label: "SEO Meta Quality",
    pass: seo.description.length >= 50 && seo.title.length >= 15 && !isHome,
    detail: problems.join(". ") || "Title and meta description look good",
  }

  checks.schemaMarkup = {
    label: "Schema Markup",
    pass: seo.jsonLdTypes.length > 0,
    detail: seo.jsonLdTypes.length ? `Schema types found: ${seo.jsonLdTypes.join(", ")}` : "No structured data (JSON-LD schema) found on the page",
  }

  const imgs = html.match(/<img\b[^>]*>/gi) ?? []
  const withAlt = imgs.filter((t) => /\salt\s*=\s*(["'])(?!\1)/i.test(t)).length
  const ratio = imgs.length ? Math.round((withAlt / imgs.length) * 100) : 100
  checks.accessibility = {
    label: "Accessibility Basics",
    pass: !!seo.lang && ratio >= 80,
    detail:
      [seo.lang ? "" : "Missing lang attribute on the <html> tag", ratio < 80 ? `Only ${ratio}% of images have alt text (${withAlt}/${imgs.length})` : ""].filter(Boolean).join(". ") ||
      "Language is set and images have alt text",
  }

  const old = [...text.matchAll(/\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+(\d{4})/gi)].some((m) => Number(m[1]) < year - 2)
  const outdated = [/covid|coronavirus|pandemic protocol/i.test(text) ? "COVID content is still on the page" : "", old ? "Content dates older than 2 years found" : ""].filter(Boolean)
  checks.outdatedContent = { label: "Content Freshness", pass: !outdated.length, detail: outdated.join(". ") || "No obvious outdated content detected" }

  return checks
}
