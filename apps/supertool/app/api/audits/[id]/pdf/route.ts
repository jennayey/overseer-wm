import { renderPdf } from "@overseer/reports/pdf"
import { auditReportHtml } from "@/lib/audit/report"
import { answer, checkId, HttpError } from "@/lib/server/http"
import { streamFile } from "@/lib/server/proposal-pdf"
import { needAudit } from "@/lib/server/store"

export const maxDuration = 60

export const GET = (_request: Request, ctx: RouteContext<"/api/audits/[id]/pdf">) =>
  answer(async () => {
    const audit = await needAudit(checkId((await ctx.params).id))
    if (!audit.audit) throw new HttpError(400, "This website has not been scanned yet.")
    return streamFile(await renderPdf(auditReportHtml(audit)), "application/pdf", `${audit.host}-audit.pdf`)
  })
