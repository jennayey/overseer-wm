"use client"

import { createContext, type ReactNode, Suspense, useContext, useEffect, useRef } from "react"
import { usePathname, useRouter } from "next/navigation"
import { ScanProgress } from "@overseer/reports/scan-progress"
import { toast } from "@overseer/ui/sonner"
import { type BatchItem, type ScanState, useScan } from "@/lib/use-scan"

const Context = createContext<ReturnType<typeof useScan> | null>(null)

export function useScans() {
  const scans = useContext(Context)
  if (!scans) throw new Error("useScans needs ScanProvider")
  return scans
}

/** Holds the scan that runs in this tab, so it carries on while people move between Seekr's screens. */
export function ScanProvider({ children }: { children: ReactNode }) {
  const scans = useScan()
  const { state } = scans
  const running = state.status === "running"
  useScanRunningTab(running, state.status === "running" ? state.batch : undefined)
  return (
    <Context.Provider value={scans}>
      {children}
      <Suspense fallback={null}>
        <AwayFromScan />
      </Suspense>
    </Context.Provider>
  )
}

/** The new scan screen shows the scan itself. Every other screen gets the progress in the corner, and a message at the end. */
function AwayFromScan() {
  const { state, stop } = useScans()
  const router = useRouter()
  const away = usePathname() !== "/scans/new"
  const wasRunning = useRef(false)
  useEffect(() => {
    if (wasRunning.current && state.status !== "running" && away) {
      const action = { label: "Open", onClick: () => router.push("/scans/new") }
      if (state.status === "error") toast.error("Scan failed", { description: state.error, action })
      else toast.success("Scan finished", { action, duration: 15_000 })
    }
    wasRunning.current = state.status === "running"
  }, [state, away, router])
  if (!away || state.status !== "running") return null
  return (
    <div className="fixed right-4 bottom-4 z-40 w-[min(26rem,calc(100vw-2rem))]">
      <RunningScan state={state} onStop={stop} />
    </div>
  )
}

const PHASE_LABEL = {
  pages: "Scanning pages",
  links: "Checking links",
  site: "Finishing PageSpeed and site checks",
  report: "Building report",
}

const finished = (batch: BatchItem[]) => batch.filter((b) => b.status === "done" || b.status === "error").length

export function RunningScan({ state, onStop }: { state: Extract<ScanState, { status: "running" }>; onStop: () => void }) {
  const { progress, batch } = state
  return (
    <ScanProgress
      label={`${batch ? `Site ${Math.min(finished(batch) + 1, batch.length)} of ${batch.length}: ` : ""}${PHASE_LABEL[progress.phase]}`}
      done={progress.done}
      total={progress.phase === "report" || progress.phase === "site" ? undefined : progress.total}
      current={progress.current}
      onStop={onStop}
    />
  )
}

/**
 * While a scan runs: the tab title says so (useful when the tab is in the background), and
 * closing the tab asks first, because the scan runs in this tab.
 */
function useScanRunningTab(running: boolean, batch?: BatchItem[]) {
  useEffect(() => {
    if (!running) return
    const before = document.title
    document.title = batch ? `Scan running (${finished(batch)}/${batch.length}) · Website QA` : "Scan running · Website QA"
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ""
    }
    window.addEventListener("beforeunload", warn)
    return () => {
      document.title = before
      window.removeEventListener("beforeunload", warn)
    }
  }, [running, batch])
}
