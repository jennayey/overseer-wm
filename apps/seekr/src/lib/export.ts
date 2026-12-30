import { downloadCsv, downloadJson, exportBaseName } from "@overseer/reports/export"
import { toCsv } from "@overseer/reports/export"
import { folderName, type ScanFile } from "@overseer/projects/save-files"
import { apiUrl } from "@/lib/base-path"
import { slim } from "@/lib/saved-scans"
import type { Report } from "@/lib/types"
import { levelOf } from "@/lib/levels"

export const exportBase = (report: Report) => exportBaseName("seekr", report.options.url, report.finishedAt)

export function exportJson(report: Report) {
  const slim = { ...report, pages: report.pages.map((p) => ({ ...p, screenshot: undefined })) }
  downloadJson(exportBase(report), slim)
}

function csvRows(report: Report) {
  const rows: unknown[][] = [["Level", "Severity", "Category", "Issue", "Details", "Element", "Pages", "Fix"]]
  for (const i of report.issues) {
    rows.push([levelOf(i) === "issue" ? "Issue" : "Warning", i.severity, i.category, i.title, i.message, i.selector ?? "", i.pages.join(" "), i.fix ?? ""])
  }
  return rows
}

export const exportCsv = (report: Report) => downloadCsv(exportBase(report), csvRows(report))

/** The PDF is made on the server from the report, on request, and never stored there. */
export async function reportPdf(report: Report): Promise<Blob> {
  const res = await fetch(apiUrl("/api/pdf"), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ report: slim(report) }),
  })
  if (!res.ok) throw new Error(`the PDF could not be made (${res.status})`)
  return res.blob()
}

/** The files saved to a project's Drive folder, and the name of their folder. */
export function driveFiles(report: Report): { folder: string; files: ScanFile[] } {
  const base = exportBase(report)
  return {
    folder: folderName(report.options.url, { single: "single", crawl: "full", verify: "verify" }[report.options.mode]),
    files: [
      { name: `${base}.pdf`, make: () => reportPdf(report) },
      { name: `${base}.csv`, make: () => new Blob([toCsv(csvRows(report))], { type: "text/csv" }) },
      { name: `${base}.json`, make: () => new Blob([JSON.stringify(slim(report))], { type: "application/json" }) },
    ],
  }
}
