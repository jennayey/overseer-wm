import { answer, checkId } from "@/lib/server/http"
import { streamFile } from "@/lib/server/proposal-pdf"
import { auditPage } from "@/lib/server/site-page"
import { needAudit } from "@/lib/server/store"

export const maxDuration = 90

/** Downloads a page of the site as it is now (HTML or MHTML). Nothing is stored. */
export const GET = (request: Request, ctx: RouteContext<"/api/audits/[id]/page-file">) =>
  answer(async () => {
    const q = new URL(request.url).searchParams
    const audit = await needAudit(checkId((await ctx.params).id))
    const page = auditPage(audit, q.get("page"))
    const format = q.get("format") === "mhtml" ? "mhtml" : "html"
    const { pageFile } = await import("@/lib/server/browse")
    const u = new URL(page)
    return streamFile(await pageFile(page, format), format === "html" ? "text/html; charset=utf-8" : "multipart/related", `${u.hostname}${u.pathname.replace(/\/+$/, "") || "-home"}.${format}`)
  })
