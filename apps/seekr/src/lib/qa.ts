import type { QaTask } from "@overseer/projects/client"
import { type Level, levelOf } from "@/lib/levels"
import type { ReportIssue } from "@/lib/types"

/** Issues with the same key are one problem type: one row in the report, and one QA task. */
export const problemKey = (i: Pick<ReportIssue, "rule" | "title">) => `${i.rule}|${i.title}`

export interface Problem {
  key: string
  title: string
  level: Level
  count: number
  /** The task's name on the dashboard. */
  name: string
}

/** One line per problem type, issues before warnings. */
export function problemTypes(issues: ReportIssue[]): Problem[] {
  const map = new Map<string, Problem>()
  for (const i of issues) {
    const key = problemKey(i)
    const p = map.get(key) ?? { key, title: i.title, level: levelOf(i), count: 0, name: "" }
    p.count++
    if (levelOf(i) === "issue") p.level = "issue"
    map.set(key, p)
  }
  return [...map.values()]
    .map((p) => ({ ...p, name: p.count > 1 ? `${p.title} (${p.count} places)` : p.title }))
    .sort((a, b) => Number(a.level === "warning") - Number(b.level === "warning"))
}

/** The task that counts for each problem on this site: an open one, otherwise the one done last. */
export function tasksByProblem(tasks: QaTask[], site: string): Map<string, QaTask> {
  const map = new Map<string, QaTask>()
  for (const t of tasks) {
    if (t.source.tool !== "seekr" || t.source.site !== site) continue
    const other = map.get(t.source.key)
    if (!other || (other.done && (!t.done || t.doneAt > other.doneAt))) map.set(t.source.key, t)
  }
  return map
}

/** Same rule as the dashboard: an open task counts, and so does one that was done after this scan. */
export const isAdded = (task: QaTask | undefined, scannedAt: string) => !!task && (!task.done || !task.doneAt || task.doneAt > scannedAt)
