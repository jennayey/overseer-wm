import type { Report } from "@/lib/types"

function download(name: string, type: string, content: string) {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

function baseName(report: Report) {
  const host = (() => {
    try {
      return new URL(report.options.url).host
    } catch {
      return "site"
    }
  })()
  return `seekr-${host}-${report.finishedAt.slice(0, 10)}`
}

export function exportJson(report: Report) {
  const slim = { ...report, pages: report.pages.map((p) => ({ ...p, screenshot: undefined })) }
  download(`${baseName(report)}.json`, "application/json", JSON.stringify(slim, null, 2))
}

export function exportCsv(report: Report) {
  const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`
  const rows = [["Severity", "Category", "Issue", "Details", "Element", "Pages", "Fix"]]
  for (const i of report.issues) {
    rows.push([i.severity, i.category, i.title, i.message, i.selector ?? "", i.pages.join(" "), i.fix ?? ""])
  }
  download(`${baseName(report)}.csv`, "text/csv", rows.map((r) => r.map(cell).join(",")).join("\n"))
}
