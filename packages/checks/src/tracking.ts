import type { CheckFinding } from "./types.ts"

/**
 * Tracking and platform detection (moved from Supertool), shared by Seekr and Supertool.
 * Works on page HTML plus the URLs the page requested.
 */

export interface Trackers {
  gtm: string[]
  ga4: string[]
  ua: string[]
  ads: string[]
  metaPixel: string[]
  /** A google-site-verification meta tag (Search Console). */
  gscMeta: boolean
}

const uniq = <T>(arr: T[]) => [...new Set(arr)]

export function detectTrackers(text: string): Trackers {
  const grab = (re: RegExp) => uniq([...text.matchAll(re)].map((m) => m[1] || m[0]))
  return {
    gtm: grab(/GTM-[A-Z0-9]{4,}/g),
    ga4: grab(/\bG-[A-Z0-9]{6,}\b/g),
    ua: grab(/UA-\d{4,}-\d+/g),
    ads: grab(/AW-\d{6,}/g),
    metaPixel: uniq([
      ...[...text.matchAll(/facebook\.com\/tr\/?\?[^"'\s]*?id=(\d{5,})/g)].map((m) => m[1]),
      ...[...text.matchAll(/fbq\(\s*['"]init['"]\s*,\s*['"](\d{5,})['"]/g)].map((m) => m[1]),
    ]),
    gscMeta: /name=["']google-site-verification["']/i.test(text),
  }
}

export interface TrackingSummary {
  pages: number
  gtm: Record<string, number>
  ga4: Record<string, number>
  ua: Record<string, number>
  ads: Record<string, number>
  metaPixel: Record<string, number>
  /** Pages with a Search Console verification tag. */
  gsc: number
}

export function emptyTracking(): TrackingSummary {
  return { pages: 0, gtm: {}, ga4: {}, ua: {}, ads: {}, metaPixel: {}, gsc: 0 }
}

/** Adds one page's trackers to the site summary. */
export function addTrackers(sum: TrackingSummary, t: Trackers): TrackingSummary {
  sum.pages++
  const bump = (map: Record<string, number>, ids: string[]) => {
    for (const id of ids) map[id] = (map[id] || 0) + 1
  }
  bump(sum.gtm, t.gtm)
  bump(sum.ga4, t.ga4)
  bump(sum.ua, t.ua)
  bump(sum.ads, t.ads)
  bump(sum.metaPixel, t.metaPixel)
  if (t.gscMeta) sum.gsc++
  return sum
}

/**
 * Site level findings. GA4 counts when an ID is on the page, or when GTM is present
 * (GA4 is often loaded through GTM, so the ID never shows in the HTML).
 */
export function trackingFindings(sum: TrackingSummary): CheckFinding[] {
  if (!sum.pages) return []
  const out: CheckFinding[] = []
  const hasGa4 = Object.keys(sum.ga4).length > 0
  const hasGtm = Object.keys(sum.gtm).length > 0
  if (!hasGa4 && !hasGtm) {
    out.push({
      rule: "tracking-ga4-missing",
      title: "Google Analytics 4 is missing",
      category: "seo",
      severity: "critical",
      message: `No GA4 measurement ID (G-...) or Google Tag Manager container found on ${sum.pages} scanned page${sum.pages === 1 ? "" : "s"}.`,
      fix: "Add the client's GA4 tag, directly or through Google Tag Manager, before handoff.",
    })
  } else if (!hasGa4 && hasGtm) {
    out.push({
      rule: "tracking-ga4-via-gtm",
      title: "GA4 not seen directly (GTM is present)",
      category: "seo",
      severity: "info",
      message: `Google Tag Manager ${Object.keys(sum.gtm).join(", ")} is installed, but no GA4 ID is in the HTML. GA4 may be set up inside GTM.`,
      fix: "Check in Tag Manager that a GA4 tag fires on all pages.",
    })
  }
  if (!sum.gsc) {
    out.push({
      rule: "tracking-gsc-missing",
      title: "Google Search Console verification not found",
      category: "seo",
      severity: "critical",
      message: "No google-site-verification meta tag found. If the site is verified by DNS instead, mark this as ignored.",
      fix: "Verify the site in Search Console (meta tag or DNS) and submit the sitemap.",
    })
  }
  if (Object.keys(sum.ua).length) {
    out.push({
      rule: "tracking-ua-legacy",
      title: "Old Universal Analytics tag",
      category: "seo",
      severity: "warning",
      message: `Universal Analytics ${Object.keys(sum.ua).join(", ")} stopped collecting data in 2023.`,
      fix: "Remove the UA tag and use GA4.",
    })
  }
  return out
}

export interface Platform {
  platforms: string[]
  server: string | null
}

export function detectPlatform(text: string, headers: Record<string, string> = {}): Platform {
  const t = (text || "").toLowerCase()
  const h: Record<string, string> = {}
  for (const [k, v] of Object.entries(headers)) h[k.toLowerCase()] = String(v).toLowerCase()
  const has = (s: string) => t.includes(s)
  const hits: string[] = []
  if (has("data-wf-page") || has(".website-files.com") || has(".webflow.io")) hits.push("Webflow")
  if (has("/wp-content/") || has("/wp-includes/")) hits.push("WordPress")
  if (has("cdn.shopify.com")) hits.push("Shopify")
  if (has("static.wixstatic.com") || h["x-wix-request-id"]) hits.push("Wix")
  if (has("static1.squarespace.com")) hits.push("Squarespace")
  if (has("framerusercontent.com")) hits.push("Framer")
  if (has("hs-scripts.com")) hits.push("HubSpot")
  if (has("cdn.builder.io")) hits.push("Builder.io")
  if (has("dudamobile") || has("irp.cdn-website.com")) hits.push("Duda")
  if (has("/_next/") || has("__next_f")) hits.push("Next.js")
  const server = [h["server"], h["x-powered-by"]].filter(Boolean).join(", ") || null
  return { platforms: uniq(hits), server }
}
