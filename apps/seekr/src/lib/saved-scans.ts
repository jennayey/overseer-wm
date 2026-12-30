import type { IssueState, IssueStatus, Report, VerifyResult } from "@/lib/types"
import { apiUrl } from "@overseer/seekr-kit/base-path.ts"

/** saving: request in flight. saved: in the team history. local: no database, kept in this browser. */
export type SaveStatus = "saving" | "saved" | "local" | "error"

export interface ScanSummary {
  id: string
  url: string
  site: string
  mode: string
  finishedAt: string
  pages: number
  issues: number
  /** null on scans saved before warnings were counted. */
  warnings: number | null
}

/**
 * Saved reports leave out screenshots (large data URLs) and the raw per-page crawl data,
 * which the report already summarizes. This keeps a 50-page crawl well under upload limits.
 */
export function slim(report: Report): Report {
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

export async function saveScanToServer(report: Report): Promise<{ status: SaveStatus; verify?: VerifyResult }> {
  try {
    const res = await fetch(apiUrl("/api/scans"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(slim(report)),
    })
    const data = await res.json().catch(() => ({}))
    if (res.ok) return { status: "saved", verify: data.verify }
    if (data.configured === false) return { status: "local" }
    console.error("Saving scan failed", res.status, data.error)
    return { status: "error" }
  } catch (err) {
    console.error("Saving scan failed", err)
    return { status: "error" }
  }
}

/** Returns null when no database is connected. */
export async function fetchScans(opts: { site?: string; limit?: number } = {}): Promise<ScanSummary[] | null> {
  const params = new URLSearchParams()
  if (opts.site) params.set("site", opts.site)
  if (opts.limit) params.set("limit", String(opts.limit))
  const res = await fetch(apiUrl(`/api/scans?${params}`))
  const data = await res.json().catch(() => ({}))
  if (data.configured === false) return null
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data.scans
}

export async function deleteScansOnServer(ids: string[]): Promise<number> {
  const res = await fetch(apiUrl("/api/scans"), {
    method: "DELETE",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ids }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data.deleted
}

export async function fetchScan(id: string): Promise<Report> {
  const res = await fetch(apiUrl(`/api/scans/${encodeURIComponent(id)}`))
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

export async function fetchStatuses(site: string): Promise<IssueStatus[] | null> {
  const res = await fetch(apiUrl(`/api/status?site=${encodeURIComponent(site)}`))
  const data = await res.json().catch(() => ({}))
  if (data.configured === false) return null
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data.statuses
}

export async function setIssueStatus(input: {
  site: string
  issueId: string
  status: IssueState | "open"
  byName?: string
  pages: string[]
  title: string
  message: string
}): Promise<IssueStatus[]> {
  const res = await fetch(apiUrl("/api/status"), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data.statuses
}

export function modeLabel(mode: string) {
  return mode === "single" ? "Single page" : mode === "verify" ? "Verify fixes" : "Site crawl"
}
