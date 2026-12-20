import { countLevels } from "@/lib/levels"
import type { Report } from "@/lib/types"

export const HISTORY_KEY = "seekr:history"
const KEY = HISTORY_KEY
const MAX = 10

export interface HistoryEntry {
  id: string
  url: string
  finishedAt: string
  /** Missing on entries saved before warnings were counted. */
  warnings?: number
  pages: number
  issues: number
}

/** Recent scans are kept in this browser only until shared history (Phase 4) lands. */
export function loadHistory(): HistoryEntry[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) || "[]")
  } catch {
    return []
  }
}

export function loadReport(id: string): Report | null {
  try {
    return JSON.parse(localStorage.getItem(`${KEY}:${id}`) || "null")
  } catch {
    return null
  }
}

export function saveToHistory(report: Report) {
  try {
    // Screenshots are too large for localStorage, so stored reports drop them.
    const slim: Report = {
      ...report,
      pages: report.pages.map((p) => ({ ...p, screenshot: undefined })),
    }
    const entry: HistoryEntry = {
      id: report.id,
      url: report.options.url,
      finishedAt: report.finishedAt,
      pages: report.pages.length,
      issues: (report.counts ?? countLevels(report.issues)).issues,
      warnings: (report.counts ?? countLevels(report.issues)).warnings,
    }
    const list = [entry, ...loadHistory().filter((h) => h.id !== entry.id)]
    for (const old of list.slice(MAX)) localStorage.removeItem(`${KEY}:${old.id}`)
    localStorage.setItem(`${KEY}:${report.id}`, JSON.stringify(slim))
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)))
  } catch {
    // Storage full or unavailable: the report still shows, it just isn't saved.
  }
}
