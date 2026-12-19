import { discoverSite } from "@overseer/crawl/sitemap"
import { assertPublicUrl, normalizeInputUrl } from "@/lib/url"

export const maxDuration = 60

/** Reads robots.txt, sitemaps and llms.txt for a site (shared crawl package). */
export async function POST(request: Request) {
  let body: { url?: string; maxPages?: number }
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 })
  }
  let url: URL
  try {
    url = normalizeInputUrl(body.url ?? "")
    assertPublicUrl(url)
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 400 })
  }
  const maxPages = Math.min(Math.max(Number(body.maxPages) || 50, 1), 500)
  try {
    const d = await discoverSite(url.toString(), { maxPages, guard: assertPublicUrl })
    return Response.json({ pages: d.pages, robotsTxt: d.robotsTxt, sitemapFound: d.sitemaps.length > 0, llmsFound: d.llmsFound })
  } catch (err) {
    return Response.json({ error: `Couldn't read the site's sitemap: ${(err as Error).message}` }, { status: 502 })
  }
}
