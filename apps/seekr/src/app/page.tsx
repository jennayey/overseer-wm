"use client"

import { RecentScans } from "@/components/recent-scans"
import { ReportView } from "@/components/report-view"
import { ScanForm } from "@/components/scan-form"
import { ScanProgress } from "@overseer/reports/scan-progress"
import { SiteHeader } from "@/components/site-header"
import { Card, CardContent } from "@overseer/ui/card"
import { useScan } from "@/lib/use-scan"

const PHASE_LABEL = {
  pages: "Scanning pages",
  links: "Checking links",
  report: "Building report",
}

export default function Home() {
  const { state, start, stop, show, reset } = useScan()

  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-8">
        {state.status === "done" ? (
          <ReportView report={state.report} onNew={reset} saved={state.saved} />
        ) : (
          <>
            <ScanForm onStart={start} disabled={state.status === "running"} />
            {state.status === "running" && (
              <ScanProgress
                label={PHASE_LABEL[state.progress.phase]}
                done={state.progress.done}
                total={state.progress.phase === "report" ? undefined : state.progress.total}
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
            {state.status !== "running" && <RecentScans onOpen={show} />}
          </>
        )}
      </main>
    </div>
  )
}
