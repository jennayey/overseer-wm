"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { GitCompare } from "lucide-react"
import { SiteHeader } from "@/components/site-header"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { fetchScans, type ScanSummary } from "@/lib/saved-scans"
import { cn } from "@/lib/utils"

type Load = { status: "loading" } | { status: "none" } | { status: "error"; error: string } | { status: "ok"; scans: ScanSummary[] }

export default function HistoryPage() {
  const router = useRouter()
  const [load, setLoad] = useState<Load>({ status: "loading" })
  const [site, setSite] = useState<string | null>(null)
  const [selected, setSelected] = useState<string[]>([])

  useEffect(() => {
    fetchScans({ limit: 200 })
      .then((scans) => setLoad(scans ? { status: "ok", scans } : { status: "none" }))
      .catch((err: Error) => setLoad({ status: "error", error: err.message }))
  }, [])

  const scans = useMemo(() => (load.status === "ok" ? load.scans : []), [load])
  const sites = useMemo(() => {
    const counts = new Map<string, number>()
    for (const s of scans) counts.set(s.site, (counts.get(s.site) ?? 0) + 1)
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1])
  }, [scans])
  const visible = site ? scans.filter((s) => s.site === site) : scans

  const toggle = (id: string) =>
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id].slice(-2)))

  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">History</h1>
            <p className="text-sm text-muted-foreground">
              Every scan your team runs. Tick two scans of the same site to compare them.
            </p>
          </div>
          <Button
            disabled={selected.length !== 2}
            onClick={() => router.push(`/compare?a=${encodeURIComponent(selected[0])}&b=${encodeURIComponent(selected[1])}`)}
          >
            <GitCompare />
            Compare selected
          </Button>
        </div>

        {load.status === "loading" && <p className="text-sm text-muted-foreground">Loading scans…</p>}
        {load.status === "error" && (
          <Card>
            <CardContent className="text-sm">
              <span className="font-medium">Couldn&apos;t load history: </span>
              {load.error}
            </CardContent>
          </Card>
        )}
        {load.status === "none" && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">No database connected</CardTitle>
              <CardDescription>
                Team history needs a database. Add Supabase in Vercel under Storage, then redeploy. Until
                then, recent scans are kept in each browser on the Scan page.
              </CardDescription>
            </CardHeader>
          </Card>
        )}
        {load.status === "ok" && scans.length === 0 && (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No scans yet. <Link href="/" className="underline">Run your first scan</Link>.
            </CardContent>
          </Card>
        )}

        {scans.length > 0 && (
          <>
            {sites.length > 1 && (
              <div className="flex flex-wrap gap-2">
                <SiteChip active={site === null} onClick={() => setSite(null)}>
                  All sites {scans.length}
                </SiteChip>
                {sites.map(([s, n]) => (
                  <SiteChip key={s} active={site === s} onClick={() => setSite(s)}>
                    {s} {n}
                  </SiteChip>
                ))}
              </div>
            )}
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10" />
                    <TableHead>Scan</TableHead>
                    <TableHead className="w-24 text-right">Score</TableHead>
                    <TableHead className="w-24 text-right">Issues</TableHead>
                    <TableHead className="w-24 text-right">Pages</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((s) => (
                    <TableRow key={s.id} data-state={selected.includes(s.id) ? "selected" : undefined}>
                      <TableCell>
                        <Checkbox
                          checked={selected.includes(s.id)}
                          onCheckedChange={() => toggle(s.id)}
                          aria-label={`Select scan of ${s.url} for comparison`}
                        />
                      </TableCell>
                      <TableCell className="max-w-0">
                        <Link href={`/scans/${encodeURIComponent(s.id)}`} className="block hover:underline">
                          <span className="block truncate font-medium">{s.url}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {s.mode === "single" ? "Single page" : "Site crawl"} · {new Date(s.finishedAt).toLocaleString()}
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{s.score}</TableCell>
                      <TableCell className="text-right tabular-nums">{s.issues}</TableCell>
                      <TableCell className="text-right tabular-nums">{s.pages}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </main>
    </div>
  )
}

function SiteChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <Button
      type="button"
      size="sm"
      variant={active ? "default" : "outline"}
      onClick={onClick}
      aria-pressed={active}
      className={cn("h-7 rounded-full px-3 text-xs")}
    >
      {children}
    </Button>
  )
}
