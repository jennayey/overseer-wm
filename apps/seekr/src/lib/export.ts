import { downloadCsv, downloadJson, exportBaseName } from "@overseer/reports/export"
import type { Report } from "@/lib/types"

const baseName = (report: Report) => exportBaseName("seekr", report.options.url, report.finishedAt)

export function exportJson(report: Report) {
  const slim = { ...report, pages: report.pages.map((p) => ({ ...p, screenshot: undefined })) }
  downloadJson(baseName(report), slim)
}

export function exportCsv(report: Report) {
  const rows: unknown[][] = [["Severity", "Category", "Issue", "Details", "Element", "Pages", "Fix"]]
  for (const i of report.issues) {
    rows.push([i.severity, i.category, i.title, i.message, i.selector ?? "", i.pages.join(" "), i.fix ?? ""])
  }
  downloadCsv(baseName(report), rows)
}
