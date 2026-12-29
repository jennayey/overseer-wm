import { useState } from "react"

/** Page numbers around the current page (starting at 1), at most `size` of them. */
export function pageWindow(page: number, total: number, size = 4): { pages: number[]; before: boolean; after: boolean } {
  const start = Math.max(1, Math.min(page - 1, total - size + 1))
  const end = Math.min(total, start + size - 1)
  return { pages: Array.from({ length: end - start + 1 }, (_, i) => start + i), before: start > 1, after: end < total }
}

/** Splits rows into pages. When a filter leaves fewer pages, it falls back to the last one. */
export function usePages<T>(rows: T[], perPage = 20) {
  const [wanted, setPage] = useState(1)
  const total = Math.max(1, Math.ceil(rows.length / perPage))
  const page = Math.min(wanted, total)
  const from = (page - 1) * perPage
  const shown = rows.slice(from, from + perPage)
  return { page, total, setPage, shown, from, shownCount: shown.length, count: rows.length }
}
