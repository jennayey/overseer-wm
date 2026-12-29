import { assertPublicUrl } from "@overseer/browser/url-guard"
import { discoverSite } from "@overseer/crawl/sitemap"
import { answer, checkId, readBody } from "@/lib/server/http"
import { needAudit, startAudit } from "@/lib/server/store"

export const maxDuration = 60

/** First step of a scan: marks it as running, then reads robots.txt, sitemaps and llms.txt. */
export const POST = (request: Request) =>
  answer(async () => {
    const audit = await needAudit(checkId((await readBody(request)).id))
    await startAudit(audit.id)
    const d = await discoverSite(audit.url, { maxPages: 500, guard: assertPublicUrl }).catch(() => null)
    return {
      url: audit.url,
      pages: d?.pages ?? [],
      site: { robotsText: d?.robotsTxt?.slice(0, 20_000) ?? "", robots: !!d?.robotsTxt, sitemap: !!d?.sitemaps.length, llms: !!d?.llmsFound },
    }
  })
