"use client"

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { saveIfConnected } from "@overseer/projects/save-files"
import { ScanProgress } from "@overseer/reports/scan-progress"
import { toast } from "@overseer/ui/sonner"
import type { CustomScan } from "@/lib/audit/custom"
import { driveFiles } from "@/lib/audit/drive-files"
import { runAudit } from "@/lib/audit/scan-client"
import { attempt, call } from "@overseer/supertool-kit/client.ts"
import type { Audit } from "@/lib/server/store"
import { useDownloads } from "./download-provider"

/**
 * Scans run in this browser tab, one website after another. The provider sits in the layout, so
 * scanning carries on while people move between Supertool's screens.
 */
export interface ScanJob {
  id: string
  host: string
}
/** Left out: the usual pages and checks. */
export interface ScanOptions {
  maxPages?: number
  custom?: CustomScan
}
interface ScanState {
  total: number
  done: number
  current: ScanJob | null
  step: string
}
interface ScanApi {
  start: (jobs: ScanJob[], options?: ScanOptions) => void
  stop: () => void
  /** Ids waiting or being scanned in this tab. */
  active: Set<string>
}

const Context = createContext<ScanApi>({ start: () => {}, stop: () => {}, active: new Set() })
export const useScans = () => useContext(Context)

/** Saves a finished scan's files to its project, if it has one. The next website doesn't wait for it. */
async function saveToDrive(job: ScanJob) {
  try {
    const { audit } = await call<{ audit: Audit }>(`/api/audits/${job.id}`)
    const { folder, files } = driveFiles(audit)
    await saveIfConnected("supertool", job.id, folder, () => files)
  } catch (err) {
    toast.error(`The files of ${job.host} weren't saved to Drive`, { description: err instanceof Error ? err.message : undefined })
  }
}

export function ScanProvider({ children }: { children: ReactNode }) {
  const router = useRouter()
  const { cards } = useDownloads()
  const queue = useRef<(ScanJob & ScanOptions)[]>([])
  const abort = useRef<AbortController | null>(null)
  const [state, setState] = useState<ScanState | null>(null)
  const [active, setActive] = useState<Set<string>>(new Set())

  const work = useCallback(async () => {
    const ctrl = new AbortController()
    abort.current = ctrl
    let failed = 0
    let count = 0
    while (queue.current.length && !ctrl.signal.aborted) {
      const job = queue.current[0]
      setState((s) => s && { ...s, current: job, step: "Starting" })
      try {
        const result = await runAudit(job.id, { maxPages: job.maxPages, custom: job.custom, signal: ctrl.signal, onStep: (step) => setState((s) => s && { ...s, step }) })
        if (result === "failed") failed++
        else void saveToDrive(job)
      } catch (err) {
        if (ctrl.signal.aborted) break
        failed++
        const detail = err instanceof Error ? err.message : "The scan stopped."
        await call("/api/scan/finish", { body: { id: job.id, problem: { label: "Scan failed", detail } } }).catch(() => {})
      }
      queue.current.shift()
      count++
      setActive(new Set(queue.current.map((j) => j.id)))
      setState((s) => s && { ...s, done: s.done + 1 })
      router.refresh()
    }
    const left = queue.current.map((j) => j.id)
    queue.current = []
    abort.current = null
    setState(null)
    setActive(new Set())
    // Stopped websites go back in line, so nothing is lost.
    if (left.length) await attempt(() => call("/api/audits/requeue", { body: { ids: left } }), "Stopped. The websites that were not finished are still queued.")
    else if (count) toast.success(`Scanned ${count} website${count === 1 ? "" : "s"}${failed ? `, ${failed} failed` : ""}.`)
    router.refresh()
  }, [router])

  const start = useCallback(
    (jobs: ScanJob[], options: ScanOptions = {}) => {
      const known = new Set(queue.current.map((j) => j.id))
      const fresh = jobs.filter((j) => !known.has(j.id)).map((j) => ({ ...j, ...options }))
      if (!fresh.length) return
      queue.current.push(...fresh)
      setActive(new Set(queue.current.map((j) => j.id)))
      setState((s) => (s ? { ...s, total: s.total + fresh.length } : { total: fresh.length, done: 0, current: fresh[0], step: "Starting" }))
      if (!abort.current) void work()
    },
    [work],
  )
  const stop = useCallback(() => abort.current?.abort(), [])
  const api = useMemo(() => ({ start, stop, active }), [start, stop, active])

  const running = state !== null
  useEffect(() => {
    if (!running) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [running])

  const pct = state ? Math.round((state.done / state.total) * 100) : null
  useEffect(() => {
    if (pct === null) return
    const before = document.title
    document.title = `${pct}% scanning · Audits and Proposals`
    return () => {
      document.title = before
    }
  }, [pct])

  return (
    <Context.Provider value={api}>
      {children}
      {/* One corner for scans and downloads, so they stack instead of covering each other. */}
      <div className="fixed right-4 bottom-4 z-40 grid max-h-[calc(100dvh-2rem)] w-[min(26rem,calc(100vw-2rem))] grid-cols-[minmax(0,1fr)] gap-3 overflow-y-auto empty:hidden">
        {cards}
        {state && (
          <ScanProgress label={`Scanning ${state.current?.host ?? ""}`} done={state.done} total={state.total} current={`${state.step}. Keep this tab open.`} onStop={stop} />
        )}
      </div>
    </Context.Provider>
  )
}
