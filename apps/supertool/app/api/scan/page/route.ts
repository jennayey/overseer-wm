import { answer, checkId, readBody } from "@/lib/server/http"
import { saveShot } from "@/lib/server/shots"
import { auditPage } from "@/lib/server/site-page"
import { needAudit } from "@/lib/server/store"

// One page per request keeps each call well under Vercel's time limit.
export const maxDuration = 120

/** Scans one page and saves its screenshot. "problem" means the site itself could not be read. */
export const POST = (request: Request) =>
  answer(async () => {
    const b = await readBody(request)
    const audit = await needAudit(checkId(b.id))
    const url = auditPage(audit, b.url)
    const { scanPage, SiteProblem, takeShot } = await import("@/lib/server/browse")
    if (b.mobile === true) {
      await saveShot(audit.id, url, "mobile", await takeShot(url, "mobile", true))
      return { ok: true }
    }
    try {
      const { scan, shot } = await scanPage(url, b.home === true)
      if (shot) await saveShot(audit.id, url, "desktop", shot)
      return { scan }
    } catch (err) {
      if (err instanceof SiteProblem) return { problem: { label: err.label, detail: err.message } }
      throw err
    }
  })
