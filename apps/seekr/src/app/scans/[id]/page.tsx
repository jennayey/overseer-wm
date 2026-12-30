"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { ReportView } from "@/components/report-view"
import { Card, CardContent } from "@overseer/ui/card"
import { fetchScan } from "@/lib/saved-scans"
import type { Report } from "@/lib/types"

export default function SavedScanPage() {
  return (
    <div className="flex flex-1 flex-col">
      <main className="grid w-full gap-4 px-4 pt-4 pb-10">
        <Suspense fallback={<p className="text-sm text-muted-foreground">Loading report…</p>}>
          <SavedScan />
        </Suspense>
      </main>
    </div>
  )
}

function SavedScan() {
  const { id } = useParams<{ id: string }>()
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchScan(id).then(setReport, (err: Error) => setError(err.message))
  }, [id])

  return report ? (
    <ReportView report={report} saved="saved" />
  ) : error ? (
    <Card>
      <CardContent className="text-sm">
        <span className="font-medium">Couldn&apos;t open this scan: </span>
        {error}{" "}
        <Link href="/" className="underline">
          Back to My scans
        </Link>
      </CardContent>
    </Card>
  ) : (
    <p className="text-sm text-muted-foreground">Loading report…</p>
  )
}
