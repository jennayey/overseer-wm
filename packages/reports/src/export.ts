/**
 * Shared export helpers (moved from Seekr). Each app decides which columns to export;
 * these build the file and start the download in the browser.
 */

/** Starts a file download in the browser. */
export function downloadFile(name: string, type: string, content: string) {
  downloadBlob(new Blob([content], { type }), name)
}

export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

/** CSV text with every cell quoted, so commas, quotes and new lines are safe. */
export function toCsv(rows: unknown[][]): string {
  const cell = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`
  return rows.map((r) => r.map(cell).join(",")).join("\n")
}

export function downloadCsv(name: string, rows: unknown[][]) {
  downloadFile(name.endsWith(".csv") ? name : `${name}.csv`, "text/csv", toCsv(rows))
}

export function downloadJson(name: string, data: unknown) {
  downloadFile(name.endsWith(".json") ? name : `${name}.json`, "application/json", JSON.stringify(data, null, 2))
}

/** File name like "seekr-example.com-2026-12-19". */
export function exportBaseName(app: string, url: string, isoDate: string): string {
  let host = "site"
  try {
    host = new URL(url).host
  } catch {}
  return `${app}-${host}-${isoDate.slice(0, 10)}`
}
