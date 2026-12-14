import type { Report } from "@/lib/types"

/** saving: request in flight. saved: in the team history. local: no database, kept in this browser. */
export type SaveStatus = "saving" | "saved" | "local" | "error"

export interface ScanSummary {
  id: string
  url: string
  site: string
  mode: string
  finishedAt: string
  score: number
  pages: number
  issues: number
}

/**
 * Saved reports leave out screenshots (large data URLs) and the raw per-page crawl data,
 * which the report already summarizes. This keeps a 50-page crawl well under upload limits.
 */
function slim(report: Report): Report {
  return {
    ...report,
    pages: report.pages.map((p) => ({
      ...p,
      screenshot: undefined,
      findings: [],
      links: [],
      internalLinks: [],
      fragmentLinks: [],
      anchorIds: [],
      styles: { elements: 0, colors: {}, backgrounds: {}, fonts: {}, fontSizes: {}, spacing: {} },
    })),
  }
}

export async function saveScanToServer(report: Report): Promise<SaveStatus> {
  try {
    const res = await fetch("/api/scans", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(slim(report)),
    })
    if (res.ok) return "saved"
    const data = await res.json().catch(() => ({}))
    if (data.configured === false) return "local"
    console.error("Saving scan failed", res.status, data.error)
    return "error"
  } catch (err) {
    console.error("Saving scan failed", err)
    return "error"
  }
}

/** Returns null when no database is connected. */
export async function fetchScans(opts: { site?: string; limit?: number } = {}): Promise<ScanSummary[] | null> {
  const params = new URLSearchParams()
  if (opts.site) params.set("site", opts.site)
  if (opts.limit) params.set("limit", String(opts.limit))
  const res = await fetch(`/api/scans?${params}`)
  const data = await res.json().catch(() => ({}))
  if (data.configured === false) return null
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data.scans
}

export async function fetchScan(id: string): Promise<Report> {
  const res = await fetch(`/api/scans/${encodeURIComponent(id)}`)
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data.report
}

export function siteOf(url: string) {
  try {
    return new URL(url).host.replace(/^www\./, "")
  } catch {
    return url
  }
}
