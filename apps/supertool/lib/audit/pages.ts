import { isCrawlable, isSameSite, pageKey } from "@overseer/crawl/links"

/** Picks which pages of a site to scan. */

export const PAGE_LIMITS = [1, 5, 10, 25, 50]
export const DEFAULT_PAGES = 10

const path = (url: string) => {
  try {
    return new URL(url).pathname.toLowerCase()
  } catch {
    return ""
  }
}

export const isContactPage = (url: string) => /contact|book|appointment|schedule/.test(path(url))

/** 2 for a page about the people, 1 for an about page, 0 otherwise. */
export function teamPageRank(url: string): number {
  const p = path(url)
  if (/\/(blog|news|category|tag|post)s?(\/|$)/.test(p)) return 0
  if (/(^|[/-])(meet[a-z-]*|our-?team|team|staff|doctors?|dentists?|providers?|physicians?|attorneys?|our-?people|trainers?|stylists?)([/-]|$)/.test(p)) return 2
  if (/(^|[/-])(about|about-us|who-we-are|our-?story|our-?practice|our-?office)([/-]|$)/.test(p)) return 1
  return 0
}

export function teamPages(urls: string[]): string[] {
  return urls
    .map((url) => ({ url, rank: teamPageRank(url) }))
    .filter((p) => p.rank)
    .sort((a, b) => b.rank - a.rank)
    .slice(0, 2)
    .map((p) => p.url)
}

/** Pages worth a full-length screenshot: the ones people look at in an audit. */
export const isKeyPage = (url: string) => isContactPage(url) || teamPageRank(url) > 0

/**
 * The pages to scan after the home page: contact, booking, team and about pages first, because
 * the business checks need them, then short addresses before deep ones.
 */
export function pickPages(home: string, candidates: string[], max: number): string[] {
  const seen = new Set([pageKey(home)])
  const pages: string[] = []
  for (const url of candidates) {
    if (!isSameSite(url, home) || !isCrawlable(url)) continue
    const key = pageKey(url)
    if (seen.has(key)) continue
    seen.add(key)
    pages.push(url)
  }
  const rank = (url: string) => (isContactPage(url) ? 0 : teamPageRank(url) ? 1 : 2 + path(url).split("/").filter(Boolean).length)
  return pages
    .map((url, i) => ({ url, i, r: rank(url) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .slice(0, Math.max(0, max - 1))
    .map((p) => p.url)
}
