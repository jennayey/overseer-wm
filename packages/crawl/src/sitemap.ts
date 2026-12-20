import { isCrawlable, isSameSite, pageKey } from "./links.ts"

/**
 * Page discovery from sitemaps (moved from Supertool's collectSitemap and discoverPages),
 * shared by Seekr and Supertool. Server only: it fetches robots.txt and sitemaps.
 * Reads Sitemap: lines in robots.txt plus /sitemap.xml on both www and non-www,
 * follows sitemap indexes up to 3 levels, and keeps same-site pages only.
 */

export interface SiteDiscovery {
  pages: string[]
  sitemaps: string[]
  /** robots.txt text, or null when there is none. */
  robotsTxt: string | null
  /** true when /llms.txt answers 200. */
  llmsFound: boolean
}

type Fetcher = (url: string) => Promise<{ ok: boolean; status: number; text: string }>

/** Fetches with a guard run on every URL first (pass assertPublicUrl from @overseer/browser/url-guard). */
export const guardedFetch = (guard: (url: URL) => void): Fetcher => async (url) => {
  guard(new URL(url))
  const res = await fetch(url, {
    redirect: "follow",
    signal: AbortSignal.timeout(10_000),
    headers: { "user-agent": "Mozilla/5.0 (compatible; OverseerBot/0.1)" },
  })
  const text = res.ok ? (await res.text()).slice(0, 5_000_000) : ""
  return { ok: res.ok, status: res.status, text }
}

export function sitemapLocs(xml: string): { locs: string[]; isIndex: boolean } {
  const locs = [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?\s*<\/loc>/gs)].map((m) =>
    m[1].trim().replace(/&amp;/g, "&"),
  )
  return { locs, isIndex: /<sitemapindex/i.test(xml) }
}

export function robotsSitemaps(robotsTxt: string): string[] {
  return [...robotsTxt.matchAll(/^\s*sitemap:\s*(\S+)/gim)].map((m) => m[1].trim())
}

/**
 * opts.guard is required unless a custom fetcher is given, so every sitemap URL (which the
 * site controls) is checked against private addresses before it is fetched.
 */
export async function discoverSite(
  startUrl: string,
  opts: { maxPages?: number } & ({ guard: (url: URL) => void; fetcher?: never } | { fetcher: Fetcher; guard?: never }),
): Promise<SiteDiscovery> {
  const max = opts.maxPages ?? 200
  const get = opts.fetcher ?? guardedFetch(opts.guard!)
  const start = new URL(startUrl)
  const origin = start.origin
  const alt = start.hostname.startsWith("www.") ? origin.replace("://www.", "://") : origin.replace("://", "://www.")

  const safeGet = async (url: string) => {
    try {
      return await get(url)
    } catch {
      return { ok: false, status: 0, text: "" }
    }
  }

  const robots = await safeGet(`${origin}/robots.txt`)
  const robotsTxt = robots.ok && !/<html/i.test(robots.text.slice(0, 500)) ? robots.text : null
  const llms = await safeGet(`${origin}/llms.txt`)

  const queue = [...new Set([...(robotsTxt ? robotsSitemaps(robotsTxt) : []), `${origin}/sitemap.xml`, `${alt}/sitemap.xml`])]
  const found = new Map<string, string>()
  const sitemaps: string[] = []
  const seen = new Set<string>()
  const depth = new Map(queue.map((q) => [q, 0]))

  while (queue.length && found.size < max) {
    const sm = queue.shift()!
    if (seen.has(sm)) continue
    seen.add(sm)
    if (!isSameSite(sm, startUrl)) continue
    const res = await safeGet(sm)
    if (!res.ok || !/<(urlset|sitemapindex)/i.test(res.text)) continue
    sitemaps.push(sm)
    const { locs, isIndex } = sitemapLocs(res.text)
    for (const loc of locs) {
      if (isIndex || /\.xml(\?|$)/i.test(loc)) {
        const d = (depth.get(sm) ?? 0) + 1
        if (d <= 3 && !depth.has(loc)) {
          depth.set(loc, d)
          queue.push(loc)
        }
      } else if (isSameSite(loc, startUrl) && isCrawlable(loc) && found.size < max) {
        const key = pageKey(loc)
        if (!found.has(key)) found.set(key, loc)
      }
    }
  }
  return { pages: [...found.values()], sitemaps, robotsTxt, llmsFound: llms.ok && llms.text.trim().length > 0 && !/<html/i.test(llms.text.slice(0, 500)) }
}
