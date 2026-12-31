import { renderPdf } from "@overseer/reports/pdf"
import { seekrReportHtml } from "@/lib/server/report-pdf"
import type { Report } from "@/lib/types"

export const maxDuration = 60

/** Makes a PDF of the posted report. Nothing is stored. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const report = body?.report as Report | undefined
  if (!report?.options?.url || !Array.isArray(report.issues) || !Array.isArray(report.pages) || !Array.isArray(report.links)) {
    return Response.json({ error: "That doesn't look like a Website QA report." }, { status: 400 })
  }
  try {
    const pdf = await renderPdf(seekrReportHtml(report))
    return new Response(Buffer.from(pdf), {
      headers: { "content-type": "application/pdf", "content-disposition": 'attachment; filename="seekr-report.pdf"' },
    })
  } catch (err) {
    console.error("PDF failed", err)
    return Response.json({ error: "Couldn't make the PDF." }, { status: 500 })
  }
}
