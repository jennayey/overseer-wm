import { applyChecks, cleanCustom, customNote } from "@/lib/audit/custom"
import { buildAudit, buildChecklist } from "@/lib/audit/merge"
import { computeScores } from "@/lib/audit/scoring"
import type { PageScan, PageSpeedData, SiteFiles } from "@/lib/audit/types"
import type { CheckResult } from "@overseer/supertool-kit/proposals/types.ts"
import { answer, checkId, HttpError, readBody, str } from "@/lib/server/http"
import { checklistFor, failAudit, finishAudit, needAudit } from "@/lib/server/store"

export const maxDuration = 60

/** Last step: puts the pieces together, scores the site and saves the audit. */
export const POST = (request: Request) =>
  answer(async () => {
    const b = await readBody(request)
    const audit = await needAudit(checkId(b.id))
    if (b.problem && typeof b.problem === "object") {
      const p = b.problem as { label?: unknown; detail?: unknown }
      await failAudit(audit.id, str(p.label, 100) || "Scan failed", str(p.detail, 1000))
      return { status: "failed" }
    }
    const pages = (Array.isArray(b.pages) ? b.pages : []) as PageScan[]
    if (!pages.length || !pages.every((p) => p && typeof p.url === "string" && Array.isArray(p.findings) && p.checks && typeof p.checks === "object")) throw new HttpError(400, "The scan results could not be read.")
    const speed = (b.speed ?? null) as PageSpeedData | null
    const { items } = await checklistFor(audit.industryId)
    const custom = cleanCustom(b.custom)
    const checklist = buildChecklist({
      pages,
      speed,
      items: applyChecks(items, custom.checks),
      desktop: (b.desktop ?? null) as Record<string, CheckResult> | null,
      mobile: (b.mobile ?? null) as Record<string, CheckResult> | null,
    })
    const notes = Array.isArray(b.notes) ? b.notes.map((n) => str(n, 300)).filter(Boolean).slice(0, 10) : []
    const note = customNote(items, custom)
    if (note) notes.unshift(note)
    const scores = computeScores(checklist, speed)
    await finishAudit(audit.id, { audit: buildAudit({ url: audit.url, pages, site: (b.site ?? null) as SiteFiles | null, notes, off: custom.off }), checklist, speed, scores })
    return { status: "done", total: scores.total }
  })
