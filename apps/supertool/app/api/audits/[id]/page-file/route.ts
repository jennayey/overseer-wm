import { strToU8, type Zippable, zipSync } from "fflate"
import { answer, checkId } from "@/lib/server/http"
import { streamFile } from "@/lib/server/proposal-pdf"
import { auditPage } from "@/lib/server/site-page"
import { needAudit } from "@/lib/server/store"

export const maxDuration = 90

/**
 * Downloads a page of the site as it is now. Nothing is stored. Besides HTML and MHTML, "bundle" is a zip
 * with everything the project download keeps of a page, and "mobile" is a phone screenshot.
 */
export const GET = (request: Request, ctx: RouteContext<"/api/audits/[id]/page-file">) =>
  answer(async () => {
    const q = new URL(request.url).searchParams
    const audit = await needAudit(checkId((await ctx.params).id))
    const page = auditPage(audit, q.get("page"))
    if (q.get("format") === "bundle") {
      const { pageBundle } = await import("@/lib/server/browse")
      const { html, mhtml, text, shot } = await pageBundle(page)
      return streamFile(zipSync({ "page.html": strToU8(html), "page.mhtml": strToU8(mhtml), "page.txt": strToU8(text), ...(shot ? { "page.jpg": [new Uint8Array(shot), { level: 0 }] as const } : {}) } as Zippable), "application/zip", "page.zip")
    }
    if (q.get("format") === "mobile") {
      const { takeShot } = await import("@/lib/server/browse")
      return streamFile(new Uint8Array(await takeShot(page, "mobile", true)), "image/jpeg", "mobile.jpg")
    }
    const format = q.get("format") === "mhtml" ? "mhtml" : "html"
    const { pageFile } = await import("@/lib/server/browse")
    const u = new URL(page)
    return streamFile(await pageFile(page, format), format === "html" ? "text/html; charset=utf-8" : "multipart/related", `${u.hostname}${u.pathname.replace(/\/+$/, "") || "-home"}.${format}`)
  })
