"use client"

import { Suspense, useEffect, useState } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { CompareView } from "@/components/compare-view"
import { SiteHeader } from "@/components/site-header"
import { Card, CardContent } from "@/components/ui/card"
import { compareReports, type Comparison } from "@/lib/compare"
import { fetchScan, fetchScans, type ScanSummary, siteOf } from "@/lib/saved-scans"

export default function ComparePage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-8">
        <Suspense fallback={<p className="text-sm text-muted-foreground">Loading…</p>}>
          <Compare />
        </Suspense>
      </main>
    </div>
  )
}

function Compare() {
  const params = useSearchParams()
  const router = useRouter()
  const a = params.get("a")
  const b = params.get("b")
  const [result, setResult] = useState<{ key: string; comparison?: Comparison; options: ScanSummary[]; error?: string } | null>(null)
  const key = `${a}|${b}`

  useEffect(() => {
    if (!b) return
    let cancelled = false
    ;(async () => {
      try {
        const after = await fetchScan(b)
        const options = (await fetchScans({ site: siteOf(after.options.url), limit: 100 })) ?? []
        // With only one scan given, compare it with the scan of the same site just before it.
        const beforeId = a ?? options.find((s) => new Date(s.finishedAt) < new Date(after.finishedAt))?.id
        if (!beforeId) {
          if (!cancelled) setResult({ key, options, error: "There is no earlier scan of this site to compare with yet. Run another scan after making fixes." })
          return
        }
        const before = await fetchScan(beforeId)
        if (!cancelled) setResult({ key, options, comparison: compareReports(before, after) })
      } catch (err) {
        if (!cancelled) setResult({ key, options: [], error: (err as Error).message })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [a, b, key])

  if (!b) {
    return (
      <Card>
        <CardContent className="text-sm">
          Pick two scans to compare on the <Link href="/scans" className="underline">History</Link> page.
        </CardContent>
      </Card>
    )
  }
  if (!result || result.key !== key) return <p className="text-sm text-muted-foreground">Loading scans…</p>
  if (result.error || !result.comparison) {
    return (
      <Card>
        <CardContent className="text-sm">
          {result.error} <Link href="/scans" className="underline">Back to history</Link>
        </CardContent>
      </Card>
    )
  }
  return (
    <CompareView
      comparison={result.comparison}
      options={result.options}
      onPick={(before, after) =>
        router.push(`/compare?a=${encodeURIComponent(before)}&b=${encodeURIComponent(after)}`)
      }
    />
  )
}
