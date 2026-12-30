"use client"

import Link from "next/link"
import { Badge } from "@overseer/ui/badge"
import { Button } from "@overseer/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@overseer/ui/card"
import { ReportView } from "@/components/report-view"
import { ScanForm } from "@/components/scan-form"
import { RunningScan, useScans } from "@/components/scan-provider"
import { SiteHeader } from "@/components/site-header"
import { countLevels } from "@/lib/levels"
import type { BatchItem } from "@/lib/use-scan"

export default function NewScanPage() {
  const { state, start, startBatch, stop, show, reset } = useScans()

  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-6xl gap-6 px-4 pt-8 pb-16">
        {state.status === "done" ? (
          <ReportView report={state.report} onNew={reset} saved={state.saved} />
        ) : state.status === "batch-done" ? (
          <BatchResults batch={state.batch} onOpen={show} onNew={reset} />
        ) : (
          <>
            <ScanForm onStart={start} onStartBatch={startBatch} disabled={state.status === "running"} />
            <div className="mx-auto grid w-full max-w-[820px] gap-6">
              {state.status === "running" && (
                <>
                  <RunningScan state={state} onStop={stop} />
                  {state.batch && <BatchResults batch={state.batch} onOpen={show} />}
                </>
              )}
              {state.status === "error" && (
                <p role="alert" className="rounded-lg border px-4 py-3 text-sm">
                  <span className="font-medium">Scan failed: </span>
                  {state.error}
                </p>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  )
}

function BatchResults({ batch, onOpen, onNew }: { batch: BatchItem[]; onOpen: (r: NonNullable<BatchItem["report"]>, saved?: BatchItem["saved"]) => void; onNew?: () => void }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <CardTitle>Bulk scan</CardTitle>
        {onNew && (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/">My scans</Link>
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
                    <Button variant="outline" size="sm" className="h-7" onClick={() => onOpen(b.report!, b.saved)}>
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
