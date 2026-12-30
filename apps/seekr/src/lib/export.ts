import { downloadCsv, downloadJson, exportBaseName } from "@overseer/reports/export"
import type { Report } from "@/lib/types"
import { levelOf } from "@/lib/levels"

export const exportBase = (report: Report) => exportBaseName("seekr", report.options.url, report.finishedAt)

export function exportJson(report: Report) {
  const slim = { ...report, pages: report.pages.map((p) => ({ ...p, screenshot: undefined })) }
  downloadJson(exportBase(report), slim)
}

export function csvRows(report: Report) {
  const rows: unknown[][] = [["Level", "Severity", "Category", "Issue", "Details", "Element", "Pages", "Fix"]]
  for (const i of report.issues) {
    rows.push([levelOf(i) === "issue" ? "Issue" : "Warning", i.severity, i.category, i.title, i.message, i.selector ?? "", i.pages.join(" "), i.fix ?? ""])
  }
  return rows
}

export const exportCsv = (report: Report) => downloadCsv(exportBase(report), csvRows(report))
