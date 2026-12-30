export type Tool = "dashboard" | "seekr" | "supertool"
export const TOOLS: Record<Tool, string> = { dashboard: "Dashboard", seekr: "Seekr", supertool: "Supertool" }

export interface Project { id: string; name: string; client: string; status: string; dueDate: string; total: number; done: number; percent: number }
export interface Answers {
  dashboard?: { projects: Project[]; workload: { name: string; activeProjects: number; openTasks: number }[] }
  seekr?: { scans: { id: string; url: string; site: string; finishedAt: string; issues: number }[] }
  supertool?: {
    audits: { id: string; host: string; status: string; total: number | null; failLabel: string | null; createdAt: string; finishedAt: string | null; proposalId: string | null }[]
    proposals: { id: string; title: string; readyAt: string | null; updatedAt: string }[]
  }
}
export interface Item { tool: Tool; why: string; title: string; detail: string; href: string; urgent: boolean }

const DAY = 864e5
/** Scans older than this are history, not something to act on. */
const FRESH_DAYS = 14
const DUE_SOON_DAYS = 7
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`
const bare = (url: string) => url.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "")

/** Whole days from today to a yyyy-mm-dd date, both in the person's own time zone. */
export function daysUntil(date: string, now = new Date()) {
  const [y, m, d] = date.split("-").map(Number)
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / DAY)
}

/** Running projects, the soonest due date first and the ones without a date last. */
export const projectsByDate = (d: NonNullable<Answers["dashboard"]>) =>
  d.projects
    .filter((p) => p.status === "active" || p.status === "prospect")
    .sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999") || a.name.localeCompare(b.name))

/** What someone should look at, the most pressing first: late projects, failed scans, due soon, drafts, then site issues. */
export function attention({ dashboard, seekr, supertool }: Answers, now = new Date()): Item[] {
  const fresh = (iso: string) => now.getTime() - Date.parse(iso) < FRESH_DAYS * DAY
  const late: Item[] = []
  const soon: Item[] = []
  for (const p of dashboard ? projectsByDate(dashboard) : []) {
    const open = p.total - p.done
    if (!p.dueDate || !open) continue
    const days = daysUntil(p.dueDate, now)
    const item = { tool: "dashboard" as const, title: p.name, detail: `${p.client ? `${p.client}, ` : ""}${plural(open, "open task")}`, href: `/dashboard/projects/${p.id}` }
    if (days < 0) late.push({ ...item, why: `${plural(-days, "day")} late`, urgent: true })
    else if (days <= DUE_SOON_DAYS) soon.push({ ...item, why: days ? `Due in ${plural(days, "day")}` : "Due today", urgent: !days })
  }
  // Only the latest scan of a site counts: a later clean or successful one settles the earlier one.
  const latest = <T,>(list: T[], site: (x: T) => string, at: (x: T) => string) => {
    const seen = new Set<string>()
    return [...list].sort((a, b) => at(b).localeCompare(at(a))).filter((x) => !seen.has(site(x)) && seen.add(site(x)))
  }
  const failed = latest(supertool?.audits ?? [], (a) => a.host, (a) => a.createdAt)
    .filter((a) => a.status === "failed" && fresh(a.createdAt))
    .map((a): Item => ({ tool: "supertool", why: "Scan failed", title: bare(a.host), detail: a.failLabel ?? "", href: `/supertool/audits/${a.id}`, urgent: true }))
  const drafts = (supertool?.proposals ?? [])
    .filter((p) => !p.readyAt)
    .map((p): Item => ({ tool: "supertool", why: "Draft proposal", title: p.title, detail: "Not marked ready", href: `/supertool/proposals/${p.id}`, urgent: false }))
  const issues = latest(seekr?.scans ?? [], (s) => s.site, (s) => s.finishedAt)
    .filter((s) => s.issues > 0 && fresh(s.finishedAt))
    .map((s): Item => ({ tool: "seekr", why: plural(s.issues, "issue"), title: bare(s.url), detail: "In the latest scan", href: `/seekr/scans/${encodeURIComponent(s.id)}`, urgent: false }))
  return [...late, ...failed, ...soon, ...drafts, ...issues]
}

export function recentScans({ seekr, supertool }: Answers) {
  const words: Record<string, string> = { queued: "Waiting", running: "Scanning", failed: "Failed" }
  return [
    ...(seekr?.scans ?? []).map((s) => ({ tool: "seekr" as const, site: bare(s.url), at: s.finishedAt, result: plural(s.issues, "issue"), href: `/seekr/scans/${encodeURIComponent(s.id)}` })),
    ...(supertool?.audits ?? []).map((a) => ({
      tool: "supertool" as const,
      site: bare(a.host),
      at: a.finishedAt ?? a.createdAt,
      result: a.status === "done" ? `Score ${a.total ?? "-"}/20` : (words[a.status] ?? a.status),
      href: `/supertool/audits/${a.id}`,
    })),
  ].sort((a, b) => b.at.localeCompare(a.at))
}
