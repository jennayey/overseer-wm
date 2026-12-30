import { analyzeScreenshot, type VisionCriterion } from "@overseer/checks/vision"
import { applyChecks, cleanCustom } from "@/lib/audit/custom"
import { TEAM_PHOTOS } from "@/lib/audit/team-photos"
import type { CheckResult } from "@overseer/supertool-kit/proposals/types.ts"
import { answer, apiKey, checkId, HttpError, readBody } from "@/lib/server/http"
import { getShot } from "@/lib/server/shots"
import { auditPage } from "@/lib/server/site-page"
import { checklistFor, needAudit } from "@/lib/server/store"

export const maxDuration = 60

/** Gemini looks at one saved screenshot. Answers { results: null } when there is no key or no screenshot. */
export const POST = (request: Request) =>
  answer(async () => {
    const b = await readBody(request)
    const audit = await needAudit(checkId(b.id))
    const key = await apiKey("gemini_api_key")
    if (!key) return { results: null, reason: "no-key" }
    const viewport = b.kind === "mobile" ? "mobile" : "desktop"
    const page = auditPage(audit, b.page)
    const shot = await getShot(audit.id, page, viewport)
    if (!shot) return { results: null, reason: "no-screenshot" }

    const { items, context } = await checklistFor(audit.industryId)
    const criteria: VisionCriterion[] =
      b.kind === "team"
        ? [TEAM_PHOTOS]
        : applyChecks(items, cleanCustom(b.custom).checks)
            .filter((i) => i.type === "gemini" && i.enabled && (viewport === "mobile" || i.id !== "mobileExperience"))
            .map((i) => ({ id: i.id, label: i.label, instruction: i.text }))
    if (!criteria.length) return { results: {} }
    try {
      const answers = await analyzeScreenshot({
        imageBase64: shot.toString("base64"),
        mimeType: "image/jpeg",
        pageUrl: page,
        criteria,
        apiKey: key,
        viewport,
        passMeans: "true when the website does this well, false when it does not, null when you cannot tell from the screenshot",
        context: context ? `About this kind of business:\n${context}` : undefined,
        model: process.env.GEMINI_MODEL || undefined,
        signal: AbortSignal.timeout(55_000),
      })
      const results: Record<string, CheckResult> = Object.fromEntries(answers.map((a) => [a.id, { label: a.label, pass: a.pass, detail: a.detail }]))
      return { results }
    } catch (err) {
      const message = (err as Error).message
      throw new HttpError(/\b429\b/.test(message) ? 429 : 502, message)
    }
  })
