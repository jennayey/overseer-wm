"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { zipSync } from "fflate"
import { BulkBar } from "@overseer/reports/bulk-bar"
import { downloadBlob, downloadCsv } from "@overseer/reports/export"
import { useSelection } from "@overseer/reports/selection"
import { Badge } from "@overseer/ui/badge"
import { Button } from "@overseer/ui/button"
import { Checkbox } from "@overseer/ui/checkbox"
import { ConfirmDialog } from "@overseer/ui/confirm-dialog"
import { Input } from "@overseer/ui/input"
import { Select } from "@overseer/ui/select"
import { toast } from "@overseer/ui/sonner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@overseer/ui/table"
import { type AuditFilters, filterAudits, NO_FILTERS, type ShownStatus, shownStatus, sortAudits, type SortKey, STATUS_LABELS } from "@/lib/audit/list"
import { attempt, call, fetchFile, shortDate } from "@/lib/client"
import type { AuditRow, ListRow } from "@/lib/server/store"
import { useScans } from "./scan-provider"
import { ScoreBadge } from "./score"

type Named = { id: string; name: string }
const PER_PAGE = 50

export function AuditList({ audits, lists, partners, industries }: { audits: AuditRow[]; lists: ListRow[]; partners: Named[]; industries: Named[] }) {
  const router = useRouter()
  const scans = useScans()
  const [filters, setFilters] = useState<AuditFilters>(NO_FILTERS)
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "date", desc: true })
  const [page, setPage] = useState(0)
  const [confirm, setConfirm] = useState<"audits" | "list" | null>(null)
  const [zipping, setZipping] = useState("")

  const rows = useMemo(() => sortAudits(filterAudits(audits, filters), sort.key, sort.desc), [audits, filters, sort])
  const ids = useMemo(() => rows.map((r) => r.id), [rows])
  const selection = useSelection(ids)
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE))
  const at = Math.min(page, pages - 1)
  const shown = rows.slice(at * PER_PAGE, (at + 1) * PER_PAGE)
  const picked = rows.filter((r) => selection.isSelected(r.id))
  const waiting = audits.filter((a) => ["queued", "interrupted"].includes(shownStatus(a)) && !scans.active.has(a.id))
  const failed = audits.filter((a) => a.status === "failed")
  const filtered = Object.values(filters).some(Boolean)

  const set = (key: keyof AuditFilters) => (e: { target: { value: string } }) => {
    setFilters((f) => ({ ...f, [key]: e.target.value }))
    setPage(0)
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
    if (!(await attempt(() => call(`/api/lists/${filters.list}`, { method: "DELETE" }), "List deleted. Its audits are still here."))) return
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
        <p className="font-medium">No audits yet</p>
        <p className="mt-1 text-sm text-muted-foreground">Scan a website, or bring in the audits from the original Supertool.</p>
        <div className="mt-4 flex justify-center gap-2">
          <Button asChild>
            <Link href="/audits/new">New audit</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/import">Import old data</Link>
          </Button>
        </div>
      </div>
    )

  const head = (key: SortKey, label: string) => (
    <TableHead aria-sort={sort.key === key ? (sort.desc ? "descending" : "ascending") : "none"}>
      <button type="button" className="hover:underline" onClick={() => setSort((s) => ({ key, desc: s.key === key ? !s.desc : key !== "site" }))}>
        {label}
        {sort.key === key ? (sort.desc ? " ↓" : " ↑") : ""}
      </button>
    </TableHead>
  )
  const pick = (key: keyof AuditFilters, label: string, options: [string, string][]) => (
    <Select aria-label={label} value={filters[key]} onChange={set(key)} className="w-40">
      <option value="">{label}</option>
      {options.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </Select>
  )
  const named = (list: Named[], none: string): [string, string][] => [...list.map((x): [string, string] => [x.id, x.name]), ["none", none]]

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input type="search" aria-label="Search websites" placeholder="Search websites" value={filters.search} onChange={set("search")} className="w-56" />
        {pick("list", "All lists", named(lists, "No list"))}
        {pick("status", "Any status", Object.entries(STATUS_LABELS))}
        {pick("tier", "Any score", [["critical", "Critical, 0 to 10"], ["leaking", "Leaking, 11 to 14"], ["healthy", "Healthy, 15 to 20"]])}
        {pick("proposal", "Any proposal", [["ready", "Ready"], ["draft", "Draft"], ["none", "No proposal"]])}
        {partners.length > 0 && pick("partner", "All partners", named(partners, "No partner"))}
        {industries.length > 0 && pick("industry", "All industries", named(industries, "No industry"))}
        {pick("days", "Any date", [["1", "Last 24 hours"], ["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"]])}
        {filtered && (
          <Button variant="ghost" size="sm" onClick={() => setFilters(NO_FILTERS)}>
            Clear filters
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <span>
          {rows.length} website{rows.length === 1 ? "" : "s"}
        </span>
        <span className="flex-1" />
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
      </div>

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
        <p className="rounded-xl border border-dashed py-12 text-center text-sm text-muted-foreground">No website matches these filters.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-8">
                <Checkbox aria-label="Select all" checked={selection.allSelected ? true : selection.someSelected ? "indeterminate" : false} onCheckedChange={selection.toggleAll} />
              </TableHead>
              {head("site", "Website")}
              <TableHead>Status</TableHead>
              {head("score", "Score")}
              {head("speed", "Mobile speed")}
              <TableHead>Proposal</TableHead>
              {head("date", "Scanned")}
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((a) => {
              const status: ShownStatus = scans.active.has(a.id) && a.status !== "running" ? "queued" : shownStatus(a)
              return (
                <TableRow key={a.id} data-state={selection.isSelected(a.id) ? "selected" : undefined}>
                  <TableCell>
                    <Checkbox aria-label={`Select ${a.host}`} checked={selection.isSelected(a.id)} onCheckedChange={() => selection.toggle(a.id)} />
                  </TableCell>
                  <TableCell className="max-w-72 truncate">
                    <Link href={`/audits/${a.id}`} className="font-medium hover:underline">
                      {a.url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge variant={status === "failed" ? "destructive" : status === "done" ? "outline" : "secondary"}>{STATUS_LABELS[status]}</Badge>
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
                  <TableCell className="text-muted-foreground">{shortDate(a.finishedAt)}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-end gap-3 text-sm">
          <Button variant="outline" size="sm" disabled={at === 0} onClick={() => setPage(at - 1)}>
            Previous
          </Button>
          <span className="text-muted-foreground">
            Page {at + 1} of {pages}
          </span>
          <Button variant="outline" size="sm" disabled={at >= pages - 1} onClick={() => setPage(at + 1)}>
            Next
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={confirm === "audits"}
        onOpenChange={() => setConfirm(null)}
        title={`Delete ${selection.selected.length} audit${selection.selected.length === 1 ? "" : "s"}?`}
        description="Their screenshots and proposals are deleted too. This cannot be undone."
        confirmLabel="Delete"
        onConfirm={remove}
      />
      <ConfirmDialog
        open={confirm === "list"}
        onOpenChange={() => setConfirm(null)}
        title={`Delete the list "${lists.find((l) => l.id === filters.list)?.name ?? ""}"?`}
        description="Only the list is deleted. Its audits stay, without a list."
        confirmLabel="Delete list"
        onConfirm={removeList}
      />
    </div>
  )
}
