"use client"

import { useCallback, useMemo, useState } from "react"

/**
 * Row selection for bulk actions (delete, export, compare), shared by Seekr and Supertool.
 * Selection is kept to ids that are still visible, so a filter change never acts on hidden rows.
 */
export function useSelection(visibleIds: string[]) {
  const [picked, setPicked] = useState<string[]>([])
  const visible = useMemo(() => new Set(visibleIds), [visibleIds])
  const selected = useMemo(() => picked.filter((id) => visible.has(id)), [picked, visible])
  const allSelected = visibleIds.length > 0 && selected.length === visibleIds.length

  const toggle = useCallback(
    (id: string) => setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id])),
    [],
  )
  const toggleAll = useCallback(
    () => setPicked(allSelected ? [] : visibleIds),
    [allSelected, visibleIds],
  )
  const clear = useCallback(() => setPicked([]), [])

  return {
    selected,
    isSelected: (id: string) => selected.includes(id),
    toggle,
    toggleAll,
    clear,
    allSelected,
    someSelected: selected.length > 0 && !allSelected,
  }
}

export type Selection = ReturnType<typeof useSelection>

/** Filters rows by a free text search over the given fields, case insensitive. */
export function matchesSearch<T>(row: T, query: string, fields: (row: T) => (string | null | undefined)[]) {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return fields(row).some((f) => f?.toLowerCase().includes(q))
}
