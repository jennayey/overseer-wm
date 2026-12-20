"use client"

import { useEffect } from "react"
import Link from "next/link"
import { ScanProgress } from "@overseer/reports/scan-progress"
import { Badge } from "@overseer/ui/badge"
import { Button } from "@overseer/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@overseer/ui/card"
import { RecentScans } from "@/components/recent-scans"
import { ReportView } from "@/components/report-view"
import { ScanForm } from "@/components/scan-form"
import { SiteHeader } from "@/components/site-header"
import { countLevels } from "@/lib/levels"
import { type BatchItem, useScan } from "@/lib/use-scan"

const PHASE_LABEL = {
  pages: "Scanning pages",
  links: "Checking links",
  site: "Finishing PageSpeed and site checks",
  report: "Building report",
}

export default function Home() {
  const { state, start, startBatch, stop, show, reset } = useScan()
  const running = state.status === "running"
  const batch = state.status === "running" ? state.batch : state.status === "batch-done" ? state.batch : undefined
  useScanRunningTab(running, batch)

  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-8">
        {state.status === "done" ? (
          <ReportView report={state.report} onNew={reset} saved={state.saved} />
        ) : state.status === "batch-done" ? (
          <BatchResults batch={state.batch} onOpen={show} onNew={reset} />
        ) : (
          <>
            <ScanForm onStart={start} onStartBatch={startBatch} disabled={running} />
            {running && batch && <BatchResults batch={batch} onOpen={show} />}
            {running && (
              <ScanProgress
                label={`${batch ? `Site ${batch.filter((b) => b.status === "done" || b.status === "error").length + 1} of ${batch.length}: ` : ""}${PHASE_LABEL[state.progress.phase]}`}
                done={state.progress.done}
                total={state.progress.phase === "report" || state.progress.phase === "site" ? undefined : state.progress.total}
                current={state.progress.current}
                onStop={stop}
              />
            )}
            {state.status === "error" && (
              <Card>
                <CardContent className="text-sm">
                  <span className="font-medium">Scan failed: </span>
                  {state.error}
                </CardContent>
              </Card>
            )}
            {!running && <RecentScans onOpen={show} />}
          </>
        )}
      </main>
    </div>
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
    const done = batch ? batch.filter((b) => b.status === "done" || b.status === "error").length : 0
    document.title = batch ? `Scan running (${done}/${batch.length}) · Seekr` : "Scan running · Seekr"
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

function BatchResults({ batch, onOpen, onNew }: { batch: BatchItem[]; onOpen: (r: NonNullable<BatchItem["report"]>) => void; onNew?: () => void }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <CardTitle>Bulk scan</CardTitle>
        {onNew && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/scans">Open history</Link>
            </Button>
            <Button size="sm" onClick={onNew}>
              New scan
            </Button>
          </div>
        )}
      </CardHeader>
      <CardContent>
        <ul className="divide-y rounded-md border">
          {batch.map((b) => {
            const c = b.report ? (b.report.counts ?? countLevels(b.report.issues)) : null
            return (
              <li key={b.url} className="flex flex-wrap items-center gap-3 px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate font-medium">{b.url}</span>
                {b.status === "waiting" && <span className="text-muted-foreground">Waiting</span>}
                {b.status === "running" && <span className="text-muted-foreground">Scanning…</span>}
                {b.status === "error" && <span className="text-muted-foreground">Failed: {b.error}</span>}
                {b.status === "done" && b.report && c && (
                  <>
                    <Badge variant={c.issues ? "default" : "secondary"}>
                      {c.issues} {c.issues === 1 ? "issue" : "issues"}
                    </Badge>
                    <Badge variant="outline">
                      {c.warnings} {c.warnings === 1 ? "warning" : "warnings"}
                    </Badge>
                    <Button variant="outline" size="sm" className="h-7" onClick={() => onOpen(b.report!)}>
                      Open report
                    </Button>
                  </>
                )}
              </li>
            )
          })}
        </ul>
      </CardContent>
    </Card>
  )
}
