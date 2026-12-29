"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Download, GitCompare, Trash2 } from "lucide-react"
import { useScans } from "@/components/scan-provider"
import { SiteHeader } from "@/components/site-header"
import { Button } from "@overseer/ui/button"
import { Checkbox } from "@overseer/ui/checkbox"
import { ConfirmDialog } from "@overseer/ui/confirm-dialog"
import { PageTitle } from "@overseer/ui/page-title"
import { toast } from "@overseer/ui/sonner"
import { BulkBar } from "@overseer/reports/bulk-bar"
import { downloadCsv, exportBaseName } from "@overseer/reports/export"
import { ListPagination } from "@overseer/reports/list-pagination"
import { ListToolbar } from "@overseer/reports/list-toolbar"
import { usePages } from "@overseer/reports/pages"
import { matchesSearch, useSelection } from "@overseer/reports/selection"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@overseer/ui/table"
import { deleteScansOnServer, fetchScans, modeLabel, type ScanSummary, siteOf } from "@/lib/saved-scans"
import { loadHistory, loadReport } from "@/lib/history"

/** local: no database is connected, so these are the last scans kept in this browser. */
type Load = { status: "loading" } | { status: "error"; error: string } | { status: "ok"; scans: ScanSummary[]; local: boolean }

const NO_FILTERS = { site: "", mode: "", results: "" }

function localScans(): ScanSummary[] {
  return loadHistory().map((h) => ({ ...h, site: siteOf(h.url), mode: "", warnings: h.warnings ?? null }))
}

export default function MyScansPage() {
  const router = useRouter()
  const [load, setLoad] = useState<Load>({ status: "loading" })
  const { show, state: scan } = useScans()
  // Changes when a scan that ran in this tab is saved, so it shows up in the list.
  const saved = scan.status === "done" ? `${scan.report.id} ${scan.saved}` : scan.status
  const [query, setQuery] = useState("")
  const [filters, setFilters] = useState(NO_FILTERS)
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)

  useEffect(() => {
    fetchScans({ limit: 2000 })
      .then((scans) => setLoad(scans ? { status: "ok", scans, local: false } : { status: "ok", scans: localScans(), local: true }))
      .catch((err: Error) => setLoad({ status: "error", error: err.message }))
  }, [saved])

  const local = load.status === "ok" && load.local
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
          (!filters.site || s.site === filters.site) &&
          (!filters.mode || s.mode === filters.mode) &&
          (!filters.results || (filters.results === "issues") === s.issues > 0) &&
          matchesSearch(s, query, (r) => [r.url, r.site]),
      ),
    [scans, filters, query],
  )
  const visibleIds = useMemo(() => visible.map((s) => s.id), [visible])
  const sel = useSelection(visibleIds)
  const selected = sel.selected
  const pages = usePages(visible)

  const exportSelected = () => {
    const rows: unknown[][] = [["Scan", "Site", "Type", "Finished", "Issues", "Warnings", "Pages"]]
    for (const s of visible.filter((s) => sel.isSelected(s.id))) {
      rows.push([s.url, s.site, modeLabel(s.mode), s.finishedAt, s.issues, s.warnings ?? "", s.pages])
    }
    downloadCsv(exportBaseName("seekr-history", "scans", new Date().toISOString()), rows)
  }

  const deleteSelected = async () => {
    setBusy(true)
    try {
      await deleteScansOnServer(selected)
      const gone = new Set(selected)
      setLoad((cur) => (cur.status === "ok" ? { ...cur, scans: cur.scans.filter((s) => !gone.has(s.id)) } : cur))
      sel.clear()
      setConfirming(false)
    } catch (err) {
      toast.error(`Couldn't delete: ${(err as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  const open = (s: ScanSummary) => {
    const report = loadReport(s.id)
    if (!report) return toast.error("This scan is no longer in this browser.")
    show(report)
    router.push("/scans/new")
  }

  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="grid w-full grid-cols-[minmax(0,1fr)] content-start gap-4 px-4 pt-8 pb-16 sm:px-8">
        <PageTitle title="My scans" />

        {load.status === "loading" && <p className="text-sm text-muted-foreground">Loading scans…</p>}
        {load.status === "error" && (
          <p role="alert" className="rounded-lg border px-4 py-3 text-sm">
            <span className="font-medium">Couldn&apos;t load your scans: </span>
            {load.error}
          </p>
        )}
        {local && (
          <p className="text-sm text-muted-foreground">
            No database is connected, so this shows the last scans made in this browser. Add Supabase in Vercel under Storage to share them with the team.
          </p>
        )}
        {load.status === "ok" && scans.length === 0 && (
          <p className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">
            No scans yet.{" "}
            <Link href="/scans/new" className="underline underline-offset-4">
              Run your first scan
            </Link>
          </p>
        )}

        {scans.length > 0 && (
          <>
            <ListToolbar
              search={query}
              onSearch={(v) => {
                setQuery(v)
                pages.setPage(1)
              }}
              placeholder="Search Websites"
              filters={[
                { id: "site", label: "Website", value: filters.site, options: sites.map(([s, n]) => [s, `${s} (${n})`]) },
                ...(local ? [] : [{ id: "mode", label: "Scan type", value: filters.mode, options: ["single", "crawl", "verify"].map((m): [string, string] => [m, modeLabel(m)]) }]),
                { id: "results", label: "Results", value: filters.results, options: [["issues", "Has issues"], ["clean", "No issues"]] },
              ]}
              onFilter={(id, value) => {
                setFilters((f) => ({ ...f, [id]: value }))
                pages.setPage(1)
              }}
              onReset={() => setFilters(NO_FILTERS)}
            />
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
              <Button size="sm" className="h-7" disabled={busy} onClick={() => setConfirming(true)}>
                <Trash2 />
                Delete
              </Button>
            </BulkBar>
            {visible.length === 0 ? (
              <p className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">No scan matches this search.</p>
            ) : (
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    {!local && (
                      <TableHead className="w-10 pl-3">
                        <Checkbox
                          checked={sel.allSelected ? true : sel.someSelected ? "indeterminate" : false}
                          onCheckedChange={sel.toggleAll}
                          aria-label="Select all scans, on every page"
                        />
                      </TableHead>
                    )}
                    <TableHead className="min-w-56">Scan</TableHead>
                    <TableHead className="w-24 text-right">Issues</TableHead>
                    <TableHead className="w-24 text-right">Warnings</TableHead>
                    <TableHead className="w-24 pr-3 text-right">Pages</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pages.shown.map((s) => (
                    <TableRow key={s.id} data-state={sel.isSelected(s.id) ? "selected" : undefined}>
                      {!local && (
                        <TableCell className="pl-3">
                          <Checkbox
                            checked={sel.isSelected(s.id)}
                            onCheckedChange={() => sel.toggle(s.id)}
                            aria-label={`Select scan of ${s.url}`}
                          />
                        </TableCell>
                      )}
                      <TableCell className="max-w-0">
                        {local ? (
                          <button type="button" onClick={() => open(s)} className="block w-full text-left hover:underline">
                            <ScanName scan={s} />
                          </button>
                        ) : (
                          <Link href={`/scans/${encodeURIComponent(s.id)}`} className="block hover:underline">
                            <ScanName scan={s} />
                          </Link>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-medium tabular-nums">{s.issues}</TableCell>
                      <TableCell className="text-right tabular-nums">{s.warnings ?? "n/a"}</TableCell>
                      <TableCell className="pr-3 text-right tabular-nums">{s.pages}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            )}
            <ListPagination pages={pages} noun={["scan", "scans"]} />
            <ConfirmDialog
              open={confirming}
              onOpenChange={setConfirming}
              title={`Delete ${selected.length} ${selected.length === 1 ? "scan" : "scans"}?`}
              description="They are removed for the whole team. This cannot be undone."
              confirmLabel="Delete"
              onConfirm={deleteSelected}
            />
          </>
        )}
      </main>
    </div>
  )
}

function ScanName({ scan }: { scan: ScanSummary }) {
  return (
    <>
      <span className="block truncate font-medium">{scan.url}</span>
      <span className="block truncate text-xs text-muted-foreground">
        {scan.mode && `${modeLabel(scan.mode)} · `}
        {new Date(scan.finishedAt).toLocaleString()}
      </span>
    </>
  )
}
