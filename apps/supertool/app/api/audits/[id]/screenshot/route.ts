import { isKeyPage } from "@/lib/audit/pages"
import { answer, checkId, HttpError, readBody } from "@/lib/server/http"
import { getShot, saveShot, type Viewport } from "@/lib/server/shots"
import { auditPage } from "@/lib/server/site-page"
import { needAudit } from "@/lib/server/store"

export const maxDuration = 90

const viewportOf = (v: unknown): Viewport => (v === "mobile" ? "mobile" : "desktop")

export const GET = (request: Request, ctx: RouteContext<"/api/audits/[id]/screenshot">) =>
  answer(async () => {
    const q = new URL(request.url).searchParams
    const shot = await getShot(checkId((await ctx.params).id), q.get("page") ?? "", viewportOf(q.get("viewport")))
    if (!shot) throw new HttpError(404, "This screenshot has expired. Take it again to see the page as it is now.")
    return new Response(new Uint8Array(shot), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=3600" } })
  })

/** Takes a screenshot again. */
export const POST = (request: Request, ctx: RouteContext<"/api/audits/[id]/screenshot">) =>
  answer(async () => {
    const audit = await needAudit(checkId((await ctx.params).id))
    const b = await readBody(request)
    const page = auditPage(audit, b.page)
    const viewport = viewportOf(b.viewport)
    const { takeShot } = await import("@/lib/server/browse")
    await saveShot(audit.id, page, viewport, await takeShot(page, viewport, viewport === "mobile" || page === audit.url || isKeyPage(page)))
  })
