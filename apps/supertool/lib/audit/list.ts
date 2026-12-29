import type { AuditRow } from "../server/store.ts"
import { tierOf } from "./scoring.ts"

export type ShownStatus = "queued" | "running" | "interrupted" | "done" | "failed"

export const STATUS_LABELS: Record<ShownStatus, string> = { queued: "Queued", running: "Scanning", interrupted: "Interrupted", done: "Done", failed: "Failed" }

/** A scan that started long ago lost its browser tab. */
const LOST_AFTER = 20 * 60_000

export function shownStatus(a: Pick<AuditRow, "status" | "startedAt">, now = Date.now()): ShownStatus {
  if (a.status === "running" && (!a.startedAt || now - Date.parse(a.startedAt) > LOST_AFTER)) return "interrupted"
  return a.status
}

export interface AuditFilters {
  search: string
  status: string
  list: string
  tier: string
  partner: string
  industry: string
  proposal: string
  days: string
}

export const NO_FILTERS: AuditFilters = { search: "", status: "", list: "", tier: "", partner: "", industry: "", proposal: "", days: "" }

const is = (filter: string, value: string | null) => !filter || (filter === "none" ? !value : filter === value)

export function filterAudits(audits: AuditRow[], f: AuditFilters, now = Date.now()): AuditRow[] {
  const q = f.search.trim().toLowerCase()
  return audits.filter(
    (a) =>
      (!q || a.url.toLowerCase().includes(q)) &&
      (!f.status || shownStatus(a, now) === f.status) &&
      (!f.tier || (a.total !== null && tierOf(a.total).tier === f.tier)) &&
      is(f.list, a.listId) &&
      is(f.partner, a.partnerId) &&
      is(f.industry, a.industryId) &&
      (!f.proposal || f.proposal === (a.proposalReady ? "ready" : a.proposalId ? "draft" : "none")) &&
      (!f.days || now - Date.parse(a.finishedAt ?? a.createdAt) <= Number(f.days) * 86_400_000),
  )
}

export type SortKey = "date" | "score" | "speed" | "site"

export function sortAudits(audits: AuditRow[], key: SortKey, desc: boolean): AuditRow[] {
  const value = (a: AuditRow) => (key === "site" ? a.host.replace(/^www\./, "") : key === "score" ? a.total : key === "speed" ? a.mobileSpeed : Date.parse(a.finishedAt ?? a.createdAt))
  return [...audits].sort((a, b) => {
    const x = value(a)
    const y = value(b)
    // Websites without a value stay at the end in both directions.
    if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1
    return (x < y ? -1 : x > y ? 1 : 0) * (desc ? -1 : 1)
  })
}
