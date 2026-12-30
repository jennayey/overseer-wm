"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { zipSync } from "fflate"
import { BulkBar } from "@overseer/reports/bulk-bar"
import { downloadBlob, downloadCsv } from "@overseer/reports/export"
import { type ListFilter, ListToolbar } from "@overseer/reports/list-toolbar"
import { ListPagination } from "@overseer/reports/list-pagination"
import { usePages } from "@overseer/reports/pages"
import { useSelection } from "@overseer/reports/selection"
import { Button } from "@overseer/ui/button"
import { Checkbox } from "@overseer/ui/checkbox"
import { ConfirmDialog } from "@overseer/ui/confirm-dialog"
import { toast } from "@overseer/ui/sonner"
import { BarActions } from "@overseer/ui/suite-header"
import { StatusDot } from "@overseer/ui/status-dot"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@overseer/ui/table"
import { type AuditFilters, filterAudits, NO_FILTERS, type ShownStatus, shownStatus, sortAudits, type SortKey, STATUS_LABELS } from "@/lib/audit/list"
import { attempt, call, fetchFile, shortDate } from "@overseer/supertool-kit/client.ts"
import type { AuditRow, ListRow } from "@/lib/server/store"
import { useScans } from "./scan-provider"
import { ScoreBadge } from "./score"

type Named = { id: string; name: string }

export function AuditList({ audits, lists, partners, industries }: { audits: AuditRow[]; lists: ListRow[]; partners: Named[]; industries: Named[] }) {
  const router = useRouter()
  const scans = useScans()
  const [filters, setFilters] = useState<AuditFilters>(NO_FILTERS)
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "date", desc: true })
  const [confirm, setConfirm] = useState<"audits" | "list" | null>(null)
  const [zipping, setZipping] = useState("")

  const rows = useMemo(() => sortAudits(filterAudits(audits, filters), sort.key, sort.desc), [audits, filters, sort])
  const ids = useMemo(() => rows.map((r) => r.id), [rows])
  const selection = useSelection(ids)
  const pages = usePages(rows)
  const picked = rows.filter((r) => selection.isSelected(r.id))
  const waiting = audits.filter((a) => ["queued", "interrupted"].includes(shownStatus(a)) && !scans.active.has(a.id))
  const failed = audits.filter((a) => a.status === "failed")

  const set = (key: string, value: string) => {
    setFilters((f) => ({ ...f, [key]: value }))
    pages.setPage(1)
  }

  async function rescan(list: AuditRow[]) {
    const ok = await attempt(() => call("/api/audits/requeue", { body: { ids: list.map((a) => a.id) } }))
    if (!ok) return
    scans.start(list.map(({ id, host }) => ({ id, host })))
    selection.clear()
    router.refresh()
  }

  async function remove() {
    const ok = await attempt(() => call("/api/audits", { method: "DELETE", body: { ids: selection.selected } }), "Deleted.")
    if (!ok) return
    setConfirm(null)
    selection.clear()
    router.refresh()
  }

  async function removeList() {
    if (!(await attempt(() => call(`/api/lists/${filters.list}`, { method: "DELETE" }), "List deleted. Its scans are still here."))) return
    setConfirm(null)
    setFilters((f) => ({ ...f, list: "" }))
    router.refresh()
  }

  function exportCsv() {
    const name = (list: Named[], id: string | null) => list.find((x) => x.id === id)?.name ?? ""
    downloadCsv(`supertool-audits-${new Date().toISOString().slice(0, 10)}`, [
      ["Website", "Status", "Score", "PageSpeed mobile", "List", "Partner", "Industry", "Proposal", "Scanned"],
      ...picked.map((a) => [a.url, STATUS_LABELS[shownStatus(a)], a.total, a.mobileSpeed, name(lists, a.listId), name(partners, a.partnerId), name(industries, a.industryId), a.proposalReady ? "Ready" : a.proposalId ? "Draft" : "", a.finishedAt ?? ""]),
    ])
  }

  async function downloadProposals() {
    const withProposal = picked.filter((a) => a.proposalId)
    const files: Record<string, [Uint8Array, { level: 0 }]> = {}
    let failures = 0
    for (const [i, a] of withProposal.entries()) {
      setZipping(`Making PDF ${i + 1} of ${withProposal.length}`)
      try {
        const { blob, name } = await fetchFile(`/api/proposals/${a.proposalId}/pdf`)
        const file = files[name] ? name.replace(/\.pdf$/, `-${i + 1}.pdf`) : name
        files[file] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }]
      } catch {
        failures++
      }
    }
    setZipping("")
    if (Object.keys(files).length) downloadBlob(new Blob([zipSync(files) as Uint8Array<ArrayBuffer>], { type: "application/zip" }), `proposals-${new Date().toISOString().slice(0, 10)}.zip`)
    if (failures) toast.error(`${failures} proposal${failures === 1 ? "" : "s"} could not be made. Try again.`)
  }

  if (!audits.length)
    return (
      <div className="rounded-xl border border-dashed px-6 py-16 text-center">
        <p className="font-medium">No scans yet</p>
        <p className="mt-1 text-sm text-muted-foreground">Scan a website, or bring in the scans from the original Supertool.</p>
        <div className="mt-4 flex justify-center gap-2">
          <Button asChild>
            <Link href="/audits/new">New Scan</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/import">Import old data</Link>
          </Button>
        </div>
      </div>
    )

  const head = (key: SortKey, label: string, className?: string) => (
    <TableHead className={className} aria-sort={sort.key === key ? (sort.desc ? "descending" : "ascending") : "none"}>
      <button type="button" className="hover:underline" onClick={() => setSort((s) => ({ key, desc: s.key === key ? !s.desc : key !== "site" }))}>
        {label}
        {sort.key === key ? (sort.desc ? " ↓" : " ↑") : ""}
      </button>
    </TableHead>
  )
  const pick = (id: Exclude<keyof AuditFilters, "search">, label: string, options: [string, string][]): ListFilter => ({ id, label, value: filters[id], options })
  const named = (list: Named[], none: string): [string, string][] => [...list.map((x): [string, string] => [x.id, x.name]), ["none", none]]

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <ListToolbar
        search={filters.search}
        onSearch={(v) => set("search", v)}
        placeholder="Search Websites"
        filters={[
          pick("list", "List", named(lists, "No list")),
          pick("status", "Status", Object.entries(STATUS_LABELS)),
          pick("tier", "Score", [["critical", "Critical, 0 to 10"], ["leaking", "Leaking, 11 to 14"], ["healthy", "Healthy, 15 to 20"]]),
          pick("proposal", "Proposal", [["ready", "Ready"], ["draft", "Draft"], ["none", "No proposal"]]),
          ...(partners.length ? [pick("partner", "Partner", named(partners, "No partner"))] : []),
          ...(industries.length ? [pick("industry", "Industry", named(industries, "No industry"))] : []),
          pick("days", "Scanned", [["1", "Last 24 hours"], ["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"]]),
        ]}
        onFilter={set}
        onReset={() => setFilters((f) => ({ ...NO_FILTERS, search: f.search }))}
      >
        <BarActions>
        {waiting.length > 0 && (
          <Button variant="outline" size="sm" onClick={() => rescan(waiting)}>
            Scan {waiting.length} waiting
          </Button>
        )}
        {failed.length > 0 && (
          <Button variant="outline" size="sm" onClick={() => rescan(failed)}>
            Scan {failed.length} failed again
          </Button>
        )}
        {filters.list && filters.list !== "none" && (
          <Button variant="outline" size="sm" onClick={() => setConfirm("list")}>
            Delete this list
          </Button>
        )}
        </BarActions>
      </ListToolbar>

      <BulkBar count={selection.selected.length} onClear={selection.clear}>
        {zipping ? <span role="status">{zipping}</span> : null}
        <Button size="sm" variant="outline" onClick={() => rescan(picked)}>
          Scan again
        </Button>
        <Button size="sm" variant="outline" onClick={exportCsv}>
          Export CSV
        </Button>
        <Button size="sm" variant="outline" disabled={!!zipping || !picked.some((a) => a.proposalId)} onClick={downloadProposals}>
          Download proposals
        </Button>
        <Button size="sm" variant="destructive" onClick={() => setConfirm("audits")}>
          Delete
        </Button>
      </BulkBar>

      {rows.length === 0 ? (
        <p className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">No website matches these filters.</p>
      ) : (
        <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10 pl-3">
                <Checkbox aria-label="Select all" checked={selection.allSelected ? true : selection.someSelected ? "indeterminate" : false} onCheckedChange={selection.toggleAll} />
              </TableHead>
              {head("site", "Website")}
              <TableHead>Status</TableHead>
              {head("score", "Score")}
              {head("speed", "Mobile speed")}
              <TableHead>Proposal</TableHead>
              {head("date", "Scanned", "pr-3 text-right")}
            </TableRow>
          </TableHeader>
          <TableBody>
            {pages.shown.map((a) => {
              const status: ShownStatus = scans.active.has(a.id) && a.status !== "running" ? "queued" : shownStatus(a)
              return (
                <TableRow key={a.id} data-state={selection.isSelected(a.id) ? "selected" : undefined}>
                  <TableCell className="pl-3">
                    <Checkbox aria-label={`Select ${a.host}`} checked={selection.isSelected(a.id)} onCheckedChange={() => selection.toggle(a.id)} />
                  </TableCell>
                  <TableCell className="max-w-72 truncate">
                    <Link href={`/audits/${a.id}`} className="font-medium hover:underline">
                      {a.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-2">
                      <StatusDot tone={status === "failed" ? "strong" : status === "done" ? "good" : status === "running" ? "busy" : "idle"} />
                      {STATUS_LABELS[status]}
                    </span>
                    {status === "failed" && a.failLabel && <span className="ml-2 text-xs text-muted-foreground">{a.failLabel}</span>}
                  </TableCell>
                  <TableCell>
                    <ScoreBadge total={a.total} />
                  </TableCell>
                  <TableCell className="tabular-nums">{a.mobileSpeed ?? "-"}</TableCell>
                  <TableCell>
                    {a.proposalId ? (
                      <Link href={`/proposals/${a.proposalId}`} className="hover:underline">
                        {a.proposalReady ? "Ready" : "Draft"}
                      </Link>
                    ) : (
                      "-"
                    )}
                  </TableCell>
                  <TableCell className="pr-3 text-right text-muted-foreground">{shortDate(a.finishedAt)}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
        </div>
      )}

      <ListPagination pages={pages} noun={["website", "websites"]} />

      <ConfirmDialog
        open={confirm === "audits"}
        onOpenChange={() => setConfirm(null)}
        title={`Delete ${selection.selected.length} scan${selection.selected.length === 1 ? "" : "s"}?`}
        description="Their screenshots and proposals are deleted too. This cannot be undone."
        confirmLabel="Delete"
        onConfirm={remove}
      />
      <ConfirmDialog
        open={confirm === "list"}
        onOpenChange={() => setConfirm(null)}
        title={`Delete the list "${lists.find((l) => l.id === filters.list)?.name ?? ""}"?`}
        description="Only the list is deleted. Its scans stay, without a list."
        confirmLabel="Delete list"
        onConfirm={removeList}
      />
    </div>
  )
}
