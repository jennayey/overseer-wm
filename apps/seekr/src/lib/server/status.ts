import type { IssueState, IssueStatus, Report, ReportIssue, VerifyResult } from "@/lib/types"
import { problemKey } from "@/lib/qa"
import { pageKey } from "@/lib/url"
import { db } from "@overseer/db"

type Row = {
  issue_id: string
  status: IssueState
  by_name: string | null
  updated_at: Date
  pages: string[]
  title: string
  message: string
}

const toStatus = (r: Row): IssueStatus => ({
  issueId: r.issue_id,
  status: r.status,
  byName: r.by_name,
  updatedAt: new Date(r.updated_at).toISOString(),
  pages: r.pages ?? [],
  title: r.title,
  message: r.message,
})

export async function listStatuses(site: string): Promise<IssueStatus[]> {
  const sql = await db()
  const rows = await sql<Row[]>`
    select issue_id, status, by_name, updated_at, pages, title, message
    from seekr.issue_status where site = ${site}
  `
  return rows.map(toStatus)
}

const SETTABLE = new Set(["open", "marked_fixed", "ignored"])

export async function setStatus(input: {
  site: string
  issueId: string
  status: string
  byName?: string | null
  pages?: unknown
  title?: string
  message?: string
}): Promise<IssueStatus[]> {
  if (!SETTABLE.has(input.status)) throw new Error("Status must be open, marked_fixed or ignored.")
  const sql = await db()
  if (input.status === "open") {
    await sql`delete from seekr.issue_status where site = ${input.site} and issue_id = ${input.issueId}`
  } else {
    const pages = Array.isArray(input.pages) ? input.pages.filter((p) => typeof p === "string").slice(0, 200) : []
    const byName = input.byName?.trim().slice(0, 60) || null
    await sql`
      insert into seekr.issue_status (site, issue_id, status, by_name, pages, title, message)
      values (
        ${input.site}, ${input.issueId}, ${input.status}, ${byName}, ${sql.json(pages)},
        ${(input.title ?? "").slice(0, 300)}, ${(input.message ?? "").slice(0, 1000)}
      )
      on conflict (site, issue_id) do update set
        status = excluded.status, by_name = excluded.by_name, pages = excluded.pages,
        title = excluded.title, message = excluded.message, updated_at = now()
    `
  }
  return listStatuses(input.site)
}

/**
 * Updates the fix tracker after a new scan of a site.
 * - A fixed or verified issue that shows up again becomes still broken.
 * - A marked fixed or still broken issue that is gone, on pages this scan checked, becomes verified.
 * Site-wide issues (no pages) are only rechecked by a full crawl. Ignored issues never change.
 */
export async function reconcileStatuses(site: string, report: Report): Promise<VerifyResult> {
  const sql = await db()
  const statuses = await listStatuses(site)
  const present = new Set(report.issues.map((i) => i.id))
  const scanned = new Set(report.pages.filter((p) => !p.error).map((p) => pageKey(p.url)))
  const result: VerifyResult = { verified: 0, stillBroken: 0 }

  for (const s of statuses) {
    if (s.status === "ignored") continue
    let next: IssueState | null = null
    if (present.has(s.issueId)) {
      if (s.status === "marked_fixed" || s.status === "verified") next = "still_broken"
    } else {
      const rechecked = s.pages.length
        ? s.pages.some((p) => scanned.has(pageKey(p)))
        : report.options.mode === "crawl"
      if (rechecked && (s.status === "marked_fixed" || s.status === "still_broken")) next = "verified"
    }
    if (!next) continue
    if (next === "verified") result.verified++
    else result.stillBroken++
    await sql`
      update seekr.issue_status set status = ${next}, updated_at = now()
      where site = ${site} and issue_id = ${s.issueId}
    `
  }
  return result
}

/** The name shown on "Marked fixed by" when a task on the dashboard was ticked. */
const BY_TASK = "a dashboard task"

/**
 * A done QA task marks its issues as fixed, so the next scan checks them. If a scan after that
 * already found an issue again, it is still broken. Reopening the task takes the mark away.
 * What someone set by hand in Seekr stays, unless the task was done later than a "still broken".
 */
export async function syncFromTasks(scanId: string, tasks: { key: string; done: boolean; doneAt: Date }[]): Promise<IssueStatus[] | null> {
  const sql = await db()
  const [scan] = await sql<{ site: string; issues: Pick<ReportIssue, "id" | "rule" | "title" | "message" | "pages">[] }[]>`
    select site, report->'issues' as issues from seekr.scans where id = ${scanId}`
  if (!scan) return null
  const byKey = new Map(tasks.map((t) => [t.key, t]))
  const current = new Map((await listStatuses(scan.site)).map((s) => [s.issueId, s]))
  const done = tasks.filter((t) => t.done)
  const since = new Date(Math.min(...done.map((t) => t.doneAt.getTime()), Date.now()))
  const later = done.length
    ? (
        await sql<{ finished_at: Date; ids: string[] }[]>`
          select finished_at, jsonb_path_query_array(report, '$.issues[*].id') as ids
          from seekr.scans where site = ${scan.site} and finished_at > ${since}`
      ).map((s) => ({ at: new Date(s.finished_at), ids: new Set(s.ids) }))
    : []

  const rows: { issue_id: string; status: IssueState; pages: string[]; title: string; message: string }[] = []
  const reopened: string[] = []
  for (const issue of scan.issues) {
    const task = byKey.get(problemKey(issue))
    if (!task) continue
    const now = current.get(issue.id)
    if (!task.done) {
      if (now?.status === "marked_fixed" && now.byName === BY_TASK) reopened.push(issue.id)
      continue
    }
    if (now && (now.status !== "still_broken" || new Date(now.updatedAt) >= task.doneAt)) continue
    const again = later.some((s) => s.at > task.doneAt && s.ids.has(issue.id))
    rows.push({ issue_id: issue.id, status: again ? "still_broken" : "marked_fixed", pages: issue.pages.slice(0, 200), title: issue.title.slice(0, 300), message: issue.message.slice(0, 1000) })
  }
  if (reopened.length) await sql`delete from seekr.issue_status where site = ${scan.site} and issue_id = any(${reopened})`
  if (rows.length) {
    await sql`
      insert into seekr.issue_status (site, issue_id, status, by_name, pages, title, message)
      select ${scan.site}, r.issue_id, r.status, ${BY_TASK}, r.pages, r.title, r.message
      from jsonb_to_recordset(${sql.json(rows)}) as r(issue_id text, status text, pages jsonb, title text, message text)
      on conflict (site, issue_id) do update set
        status = excluded.status, by_name = excluded.by_name, pages = excluded.pages,
        title = excluded.title, message = excluded.message, updated_at = now()`
  }
  return listStatuses(scan.site)
}
