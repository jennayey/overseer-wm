"use client"

import { useEffect, useMemo, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { Card, CardContent, CardHeader, CardTitle } from "@overseer/ui/card"
import { type HistoryEntry, HISTORY_KEY, loadReport } from "@/lib/history"
import { fetchScans, type ScanSummary } from "@/lib/saved-scans"
import type { Report } from "@/lib/types"

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback)
  return () => window.removeEventListener("storage", callback)
}

const rowClass =
  "flex items-center justify-between gap-4 rounded-md px-2 py-2 text-left text-sm hover:bg-accent"

/** Team history when a database is connected, otherwise this browser's recent scans. */
export function RecentScans({ onOpen }: { onOpen: (r: Report) => void }) {
  const [team, setTeam] = useState<ScanSummary[] | null | undefined>(undefined)
  useEffect(() => {
    fetchScans({ limit: 8 }).then(setTeam, () => setTeam(null))
  }, [])

  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(HISTORY_KEY) ?? "[]", () => "[]")
  const local = useMemo<HistoryEntry[]>(() => {
    try {
      return JSON.parse(raw)
    } catch {
      return []
    }
  }, [raw])

  if (team === undefined) return null

  if (team) {
    if (!team.length) return null
    return (
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-base">Recent team scans</CardTitle>
          <Link href="/scans" className="text-sm text-muted-foreground hover:underline">
            View all history
          </Link>
        </CardHeader>
        <CardContent className="grid gap-1">
          {team.map((h) => (
            <Link key={h.id} href={`/scans/${encodeURIComponent(h.id)}`} className={rowClass}>
              <Row url={h.url} issues={h.issues} warnings={h.warnings} pages={h.pages} finishedAt={h.finishedAt} />
            </Link>
          ))}
        </CardContent>
      </Card>
    )
  }

  if (!local.length) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Recent scans</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-1">
        {local.map((h) => (
          <button
            key={h.id}
            type="button"
            onClick={() => {
              const r = loadReport(h.id)
              if (r) onOpen(r)
            }}
            className={rowClass}
          >
            <Row url={h.url} issues={h.issues} warnings={h.warnings} pages={h.pages} finishedAt={h.finishedAt} />
          </button>
        ))}
      </CardContent>
    </Card>
  )
}

function Row(h: { url: string; issues: number; warnings?: number | null; pages: number; finishedAt: string }) {
  return (
    <>
      <span className="truncate font-medium">{h.url}</span>
      <span className="shrink-0 text-muted-foreground tabular-nums">
        {h.issues} issues{h.warnings != null && ` · ${h.warnings} warnings`} · {h.pages} {h.pages === 1 ? "page" : "pages"} ·{" "}
        {new Date(h.finishedAt).toLocaleString()}
      </span>
    </>
  )
}
