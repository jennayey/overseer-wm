"use client"

import { RecentScans } from "@/components/recent-scans"
import { ReportView } from "@/components/report-view"
import { ScanForm } from "@/components/scan-form"
import { ScanProgress } from "@/components/scan-progress"
import { SiteHeader } from "@/components/site-header"
import { Card, CardContent } from "@/components/ui/card"
import { useScan } from "@/lib/use-scan"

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
            {state.status === "running" && <ScanProgress progress={state.progress} onStop={stop} />}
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
