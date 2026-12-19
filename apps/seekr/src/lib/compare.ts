import { type Level, levelOf } from "@/lib/levels"
import type { Report, ReportIssue } from "@/lib/types"
import { pageKey } from "@/lib/url"

export interface Comparison {
  before: Report
  after: Report
  /** In the newer scan only. */
  added: ReportIssue[]
  /** In the older scan only, on pages the newer scan checked. */
  fixed: ReportIssue[]
  /** In both scans. */
  remaining: ReportIssue[]
  /** In the older scan only, but the newer scan didn't check those pages. */
  notRechecked: ReportIssue[]
  levels: Record<Level, { before: number; after: number }>
}

/** Compares two scans. Issues match by id, which comes from the rule, element and message. */
export function compareReports(a: Report, b: Report): Comparison {
  const [before, after] = new Date(a.finishedAt) <= new Date(b.finishedAt) ? [a, b] : [b, a]
  const afterIds = new Set(after.issues.map((i) => i.id))
  const beforeIds = new Set(before.issues.map((i) => i.id))
  const afterPages = new Set(after.pages.filter((p) => !p.error).map((p) => pageKey(p.url)))

  const fixed: ReportIssue[] = []
  const notRechecked: ReportIssue[] = []
  for (const issue of before.issues) {
    if (afterIds.has(issue.id)) continue
    const rechecked = issue.pages.length === 0 || issue.pages.some((p) => afterPages.has(pageKey(p)))
    ;(rechecked ? fixed : notRechecked).push(issue)
  }

  const levels = { issue: { before: 0, after: 0 }, warning: { before: 0, after: 0 } }
  for (const i of before.issues) levels[levelOf(i)].before++
  for (const i of after.issues) levels[levelOf(i)].after++

  return {
    before,
    after,
    added: after.issues.filter((i) => !beforeIds.has(i.id)),
    fixed,
    remaining: after.issues.filter((i) => beforeIds.has(i.id)),
    notRechecked,
    levels,
  }
}
