"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Download, GitCompare, Trash2 } from "lucide-react"
import { SiteHeader } from "@/components/site-header"
import { Button } from "@overseer/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@overseer/ui/card"
import { Checkbox } from "@overseer/ui/checkbox"
import { Input } from "@overseer/ui/input"
import { BulkBar } from "@overseer/reports/bulk-bar"
import { downloadCsv, exportBaseName } from "@overseer/reports/export"
import { matchesSearch, useSelection } from "@overseer/reports/selection"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@overseer/ui/table"
import { deleteScansOnServer, fetchScans, modeLabel, type ScanSummary } from "@/lib/saved-scans"
import { cn } from "@overseer/ui/utils"

type Load = { status: "loading" } | { status: "none" } | { status: "error"; error: string } | { status: "ok"; scans: ScanSummary[] }

export default function HistoryPage() {
  const router = useRouter()
  const [load, setLoad] = useState<Load>({ status: "loading" })
  const [site, setSite] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [mode, setMode] = useState("all")
  const [onlyOpen, setOnlyOpen] = useState(false)
  const [busy, setBusy] = useState(false)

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
  const visible = useMemo(
    () =>
      scans.filter(
        (s) =>
          (!site || s.site === site) &&
          (mode === "all" || s.mode === mode) &&
          (!onlyOpen || s.issues > 0) &&
          matchesSearch(s, query, (r) => [r.url, r.site]),
      ),
    [scans, site, mode, onlyOpen, query],
  )
  const visibleIds = useMemo(() => visible.map((s) => s.id), [visible])
  const sel = useSelection(visibleIds)
  const selected = sel.selected

  const exportSelected = () => {
    const rows: unknown[][] = [["Scan", "Site", "Type", "Finished", "Issues", "Warnings", "Pages"]]
    for (const s of visible.filter((s) => sel.isSelected(s.id))) {
      rows.push([s.url, s.site, modeLabel(s.mode), s.finishedAt, s.issues, s.warnings ?? "", s.pages])
    }
    downloadCsv(exportBaseName("seekr-history", "scans", new Date().toISOString()), rows)
  }

  const deleteSelected = async () => {
    if (!window.confirm(`Delete ${selected.length} ${selected.length === 1 ? "scan" : "scans"} from team history? This can't be undone.`)) return
    setBusy(true)
    try {
      await deleteScansOnServer(selected)
      const gone = new Set(selected)
      setLoad((cur) => (cur.status === "ok" ? { status: "ok", scans: cur.scans.filter((s) => !gone.has(s.id)) } : cur))
      sel.clear()
    } catch (err) {
      window.alert(`Couldn't delete: ${(err as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">History</h1>
            <p className="text-sm text-muted-foreground">
              Every scan your team runs. Tick scans to export or delete them, or tick two of the same site to compare.
            </p>
          </div>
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
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by URL"
                aria-label="Search scans"
                className="h-8 w-64"
              />
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                aria-label="Scan type"
                className="h-8 rounded-md border border-input bg-transparent px-2 text-sm"
              >
                <option value="all">All scan types</option>
                <option value="single">Single page</option>
                <option value="crawl">Site crawl</option>
                <option value="verify">Verify fixes</option>
              </select>
              <SiteChip active={onlyOpen} onClick={() => setOnlyOpen((v) => !v)}>
                Has issues
              </SiteChip>
              <span className="text-sm text-muted-foreground">
                {visible.length} of {scans.length} scans
              </span>
            </div>
            <BulkBar count={selected.length} onClear={sel.clear}>
              <Button
                size="sm"
                variant="outline"
                className="h-7"
                disabled={selected.length !== 2}
                title={selected.length !== 2 ? "Pick exactly two scans to compare" : undefined}
                onClick={() => router.push(`/compare?a=${encodeURIComponent(selected[0])}&b=${encodeURIComponent(selected[1])}`)}
              >
                <GitCompare />
                Compare
              </Button>
              <Button size="sm" variant="outline" className="h-7" onClick={exportSelected}>
                <Download />
                Export CSV
              </Button>
              <Button size="sm" className="h-7" disabled={busy} onClick={deleteSelected}>
                <Trash2 />
                Delete
              </Button>
            </BulkBar>
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">
                      <Checkbox
                        checked={sel.allSelected}
                        onCheckedChange={sel.toggleAll}
                        aria-label="Select all shown scans"
                      />
                    </TableHead>
                    <TableHead>Scan</TableHead>
                    <TableHead className="w-24 text-right">Issues</TableHead>
                    <TableHead className="w-24 text-right">Warnings</TableHead>
                    <TableHead className="w-24 text-right">Pages</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visible.map((s) => (
                    <TableRow key={s.id} data-state={sel.isSelected(s.id) ? "selected" : undefined}>
                      <TableCell>
                        <Checkbox
                          checked={sel.isSelected(s.id)}
                          onCheckedChange={() => sel.toggle(s.id)}
                          aria-label={`Select scan of ${s.url}`}
                        />
                      </TableCell>
                      <TableCell className="max-w-0">
                        <Link href={`/scans/${encodeURIComponent(s.id)}`} className="block hover:underline">
                          <span className="block truncate font-medium">{s.url}</span>
                          <span className="block truncate text-xs text-muted-foreground">
                            {modeLabel(s.mode)} · {new Date(s.finishedAt).toLocaleString()}
                          </span>
                        </Link>
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{s.issues}</TableCell>
                      <TableCell className="text-right tabular-nums">{s.warnings ?? "n/a"}</TableCell>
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
