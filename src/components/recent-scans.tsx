"use client"

import { useMemo, useSyncExternalStore } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { type HistoryEntry, HISTORY_KEY, loadReport } from "@/lib/history"
import type { Report } from "@/lib/types"

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback)
  return () => window.removeEventListener("storage", callback)
}

export function RecentScans({ onOpen }: { onOpen: (r: Report) => void }) {
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(HISTORY_KEY) ?? "[]",
    () => "[]",
  )
  const items = useMemo<HistoryEntry[]>(() => {
    try {
      return JSON.parse(raw)
    } catch {
      return []
    }
  }, [raw])
  if (!items.length) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Recent scans</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-1">
        {items.map((h) => (
          <button
            key={h.id}
            type="button"
            onClick={() => {
              const r = loadReport(h.id)
              if (r) onOpen(r)
            }}
            className="flex items-center justify-between gap-4 rounded-md px-2 py-2 text-left text-sm hover:bg-accent"
          >
            <span className="truncate font-medium">{h.url}</span>
            <span className="shrink-0 text-muted-foreground tabular-nums">
              {h.score}/100 · {h.issues} issues · {h.pages} {h.pages === 1 ? "page" : "pages"} ·{" "}
              {new Date(h.finishedAt).toLocaleString()}
            </span>
          </button>
        ))}
      </CardContent>
    </Card>
  )
}
