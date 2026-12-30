import { folderName, type ScanFile } from "@overseer/projects/save-files"
import { toCsv } from "@overseer/reports/export"
import { apiUrl } from "@overseer/seekr-kit/base-path.ts"
import { csvRows, exportBase } from "@/lib/export"
import { slim } from "@/lib/saved-scans"
import type { Report } from "@/lib/types"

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
