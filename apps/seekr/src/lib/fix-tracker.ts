"use client"

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react"
import { loadIgnoreWords, loadSpellLists } from "@overseer/seekr-kit/ignore-words.ts"
import { fetchStatuses, saveScanToServer, setIssueStatus, siteOf } from "@/lib/saved-scans"
import type { IssueState, IssueStatus, Report, ReportIssue, VerifyResult } from "@/lib/types"
import { runScan, type ScanProgress } from "@/lib/use-scan"

const NAME_KEY = "seekr:name"
const NAME_EVENT = "seekr:name-changed"

function subscribeName(cb: () => void) {
  window.addEventListener("storage", cb)
  window.addEventListener(NAME_EVENT, cb)
  return () => {
    window.removeEventListener("storage", cb)
    window.removeEventListener(NAME_EVENT, cb)
  }
}

/** The optional name shown on "Marked fixed by ...", remembered in this browser. */
export function useMyName(): [string, (name: string) => void] {
  const name = useSyncExternalStore(subscribeName, () => localStorage.getItem(NAME_KEY) ?? "", () => "")
  const set = useCallback((n: string) => {
    try {
      localStorage.setItem(NAME_KEY, n.slice(0, 60))
      window.dispatchEvent(new Event(NAME_EVENT))
    } catch {}
  }, [])
  return [name, set]
}

export type TrackerState = IssueState | "open"

export interface Tracker {
  enabled: boolean
  error: string | null
  stateOf: (issue: ReportIssue) => TrackerState
  statusOf: (issue: ReportIssue) => IssueStatus | undefined
  set: (issue: ReportIssue, state: "open" | "marked_fixed" | "ignored") => Promise<void>
  counts: { total: number; fixed: number; verified: number; markedFixed: number; stillBroken: number; ignored: number }
  verify: () => Promise<void>
  stopVerify: () => void
  verifying: ScanProgress | null
  lastVerify: (VerifyResult & { pages: number }) | null
  pagesToVerify: string[]
  /** Shows statuses that another call returned. */
  apply: (statuses: IssueStatus[]) => void
}

/** Fix tracker for one report. Statuses are shared by everyone on the team, per site. */
export function useFixTracker(report: Report, enabled: boolean): Tracker {
  const site = siteOf(report.options.url)
  const [name] = useMyName()
  const [statuses, setStatuses] = useState<IssueStatus[]>([])
  const [error, setError] = useState<string | null>(null)
  const [verifying, setVerifying] = useState<ScanProgress | null>(null)
  const [lastVerify, setLastVerify] = useState<(VerifyResult & { pages: number }) | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    fetchStatuses(site).then(
      (s) => !cancelled && s && setStatuses(s),
      (err: Error) => !cancelled && setError(err.message),
    )
    return () => {
      cancelled = true
    }
  }, [site, enabled])

  const byId = useMemo(() => new Map(statuses.map((s) => [s.issueId, s])), [statuses])
  const statusOf = useCallback((i: ReportIssue) => byId.get(i.id), [byId])
  const stateOf = useCallback((i: ReportIssue): TrackerState => byId.get(i.id)?.status ?? "open", [byId])

  const set = useCallback(
    async (issue: ReportIssue, state: "open" | "marked_fixed" | "ignored") => {
      // Show the change right away; the server's answer replaces it.
      setStatuses((cur) => {
        const rest = cur.filter((s) => s.issueId !== issue.id)
        if (state === "open") return rest
        return [
          ...rest,
          {
            issueId: issue.id,
            status: state,
            byName: name || null,
            updatedAt: new Date().toISOString(),
            pages: issue.pages,
            title: issue.title,
            message: issue.message,
          },
        ]
      })
      try {
        setStatuses(
          await setIssueStatus({
            site,
            issueId: issue.id,
            status: state,
            byName: name,
            pages: issue.pages,
            title: issue.title,
            message: issue.message,
          }),
        )
        setError(null)
      } catch (err) {
        setError((err as Error).message)
      }
    },
    [site, name],
  )

  const counts = useMemo(() => {
    let fixed = 0
    let verified = 0
    let markedFixed = 0
    let stillBroken = 0
    let ignored = 0
    for (const issue of report.issues) {
      const s = byId.get(issue.id)?.status
      if (s === "ignored") ignored++
      if (s === "marked_fixed") markedFixed++
      if (s === "verified") verified++
      if (s === "still_broken") stillBroken++
      if (s === "marked_fixed" || s === "verified") fixed++
    }
    return { total: report.issues.length - ignored, fixed, verified, markedFixed, stillBroken, ignored }
  }, [report, byId])

  // Pages where something is marked fixed in this report. Site-wide issues need a full scan instead.
  const pagesToVerify = useMemo(() => {
    const pages = new Set<string>()
    for (const issue of report.issues) {
      if (byId.get(issue.id)?.status === "marked_fixed") for (const p of issue.pages) pages.add(p)
    }
    return Array.from(pages)
  }, [report, byId])

  const verify = useCallback(async () => {
    if (!pagesToVerify.length) return
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setError(null)
    setVerifying({ phase: "pages", done: 0, total: pagesToVerify.length })
    try {
      const rescan = await runScan(
        {
          url: report.options.url,
          mode: "verify",
          maxPages: pagesToVerify.length,
          pages: pagesToVerify,
          ignoreWords: loadIgnoreWords(),
          spellLists: loadSpellLists(),
        },
        setVerifying,
        controller.signal,
      )
      const saved = await saveScanToServer(rescan)
      if (saved.status !== "saved") throw new Error("Couldn't save the verify scan to team history.")
      setLastVerify({ ...(saved.verify ?? { verified: 0, stillBroken: 0 }), pages: rescan.pages.length })
      const fresh = await fetchStatuses(site)
      if (fresh) setStatuses(fresh)
    } catch (err) {
      if (!controller.signal.aborted) setError((err as Error).message)
    } finally {
      setVerifying(null)
    }
  }, [pagesToVerify, report.options.url, site])

  const stopVerify = useCallback(() => abortRef.current?.abort(), [])

  return { enabled, error, stateOf, statusOf, set, counts, verify, stopVerify, verifying, lastVerify, pagesToVerify, apply: setStatuses }
}
