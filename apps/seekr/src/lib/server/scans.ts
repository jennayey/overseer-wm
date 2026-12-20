import { countLevels } from "@/lib/levels"
import type { Report } from "@/lib/types"
import { db } from "@overseer/db"
import { reconcileStatuses } from "./status"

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

export function siteOf(url: string) {
  try {
    return new URL(url).host.replace(/^www\./, "")
  } catch {
    return url
  }
}

/**
 * Saved reports leave out screenshots (large data URLs) and the raw per-page crawl data,
 * which the report already summarizes. This keeps a 50-page crawl well under upload limits.
 */
export function slimReport(report: Report): Report {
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

export async function saveScan(report: Report) {
  const sql = await db()
  const slim = slimReport(report)
  const counts = report.counts ?? countLevels(report.issues)
  await sql`
    insert into seekr.scans (id, url, site, mode, finished_at, score, pages, issues, warnings, report)
    values (
      ${report.id}, ${report.options.url}, ${siteOf(report.options.url)}, ${report.options.mode},
      ${report.finishedAt}, ${Math.round(report.score ?? 0)}, ${report.pages.length}, ${counts.issues}, ${counts.warnings},
      ${sql.json(JSON.parse(JSON.stringify(slim)))}
    )
    on conflict (id) do nothing
  `
  return reconcileStatuses(siteOf(report.options.url), report)
}

export async function listScans(opts: { site?: string; limit: number }): Promise<ScanSummary[]> {
  const sql = await db()
  const rows = await sql<
    { id: string; url: string; site: string; mode: string; finished_at: Date; pages: number; issues: number; warnings: number | null }[]
  >`
    select id, url, site, mode, finished_at, pages, issues, warnings
    from seekr.scans
    ${opts.site ? sql`where site = ${opts.site}` : sql``}
    order by finished_at desc
    limit ${opts.limit}
  `
  return rows.map((r) => ({
    id: r.id,
    url: r.url,
    site: r.site,
    mode: r.mode,
    finishedAt: new Date(r.finished_at).toISOString(),
    pages: r.pages,
    issues: r.issues,
    warnings: r.warnings,
  }))
}

export async function getScan(id: string): Promise<Report | null> {
  const sql = await db()
  const rows = await sql<{ report: Report }[]>`select report from seekr.scans where id = ${id}`
  return rows[0]?.report ?? null
}

export async function deleteScan(id: string) {
  const sql = await db()
  await sql`delete from seekr.scans where id = ${id}`
}

/** Bulk delete from History. Returns how many scans were removed. */
export async function deleteScans(ids: string[]) {
  if (!ids.length) return 0
  const sql = await db()
  const rows = await sql`delete from seekr.scans where id = any(${ids}) returning id`
  return rows.length
}
