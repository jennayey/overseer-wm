"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { ReportView } from "@/components/report-view"
import { SiteHeader } from "@/components/site-header"
import { Card, CardContent } from "@/components/ui/card"
import { fetchScan } from "@/lib/saved-scans"
import type { Report } from "@/lib/types"

export default function SavedScanPage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-8">
        <Suspense fallback={<p className="text-sm text-muted-foreground">Loading report…</p>}>
          <SavedScan />
        </Suspense>
      </main>
    </div>
  )
}

function SavedScan() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [report, setReport] = useState<Report | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchScan(id).then(setReport, (err: Error) => setError(err.message))
  }, [id])

  return report ? (
    <ReportView report={report} onNew={() => router.push("/")} saved="saved" />
  ) : error ? (
    <Card>
      <CardContent className="text-sm">
        <span className="font-medium">Couldn&apos;t open this scan: </span>
        {error}{" "}
        <Link href="/scans" className="underline">
          Back to history
        </Link>
      </CardContent>
    </Card>
  ) : (
    <p className="text-sm text-muted-foreground">Loading report…</p>
  )
}
