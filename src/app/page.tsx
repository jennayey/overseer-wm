"use client"

import { RecentScans } from "@/components/recent-scans"
import { ReportView } from "@/components/report-view"
import { ScanForm } from "@/components/scan-form"
import { ScanProgress } from "@/components/scan-progress"
import { Card, CardContent } from "@/components/ui/card"
import { useScan } from "@/lib/use-scan"

export default function Home() {
  const { state, start, stop, show, reset } = useScan()

  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4">
          <span className="text-lg font-semibold tracking-tight">Seekr</span>
          <span className="text-sm text-muted-foreground">Website QA</span>
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-8">
        {state.status === "done" ? (
          <ReportView report={state.report} onNew={reset} />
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
