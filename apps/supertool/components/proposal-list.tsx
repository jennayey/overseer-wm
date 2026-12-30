"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { downloadBlob } from "@overseer/reports/export"
import { ListPagination } from "@overseer/reports/list-pagination"
import { ListToolbar } from "@overseer/reports/list-toolbar"
import { usePages } from "@overseer/reports/pages"
import { Badge } from "@overseer/ui/badge"
import { Button } from "@overseer/ui/button"
import { ConfirmDialog } from "@overseer/ui/confirm-dialog"
import { BarActions } from "@overseer/ui/suite-header"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@overseer/ui/table"
import { attempt, call, fetchFile, shortDate } from "@overseer/supertool-kit/client.ts"
import { PROPOSAL_TYPE_LABELS, type ProposalType } from "@overseer/supertool-kit/proposals/types.ts"
import type { ProposalRow } from "@/lib/server/store"

export function ProposalList({ proposals }: { proposals: ProposalRow[] }) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [type, setType] = useState("")
  const [ready, setReady] = useState("")
  const [busy, setBusy] = useState("")
  const [remove, setRemove] = useState<ProposalRow | null>(null)
  const rows = proposals.filter((p) => p.title.toLowerCase().includes(search.trim().toLowerCase()) && (!type || p.type === type) && (!ready || (ready === "ready") === !!p.readyAt))
  const pages = usePages(rows)

  async function create(kind: ProposalType) {
    setBusy(kind)
    await attempt(async () => {
      const { id } = await call<{ id: string }>("/api/proposals", { body: { type: kind } })
      router.push(`/proposals/${id}`)
    })
    setBusy("")
  }
  async function pdf(p: ProposalRow) {
    setBusy(p.id)
    await attempt(async () => {
      const f = await fetchFile(`/api/proposals/${p.id}/pdf`)
      downloadBlob(f.blob, f.name)
    })
    setBusy("")
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <ListToolbar
        search={search}
        onSearch={(v) => {
          setSearch(v)
          pages.setPage(1)
        }}
        placeholder="Search Proposals"
        filters={[
          { id: "type", label: "Type", value: type, options: Object.entries(PROPOSAL_TYPE_LABELS) },
          { id: "ready", label: "State", value: ready, options: [["ready", "Ready"], ["draft", "Draft"]] },
        ]}
        onFilter={(id, v) => {
          if (id === "type") setType(v)
          else setReady(v)
          pages.setPage(1)
        }}
        onReset={() => {
          setType("")
          setReady("")
        }}
      >
        <BarActions>
        <Button variant="outline" size="sm" disabled={!!busy} onClick={() => create("website")}>
          New website proposal
        </Button>
        <Button variant="outline" size="sm" disabled={!!busy} onClick={() => create("ads")}>
          New paid ads proposal
        </Button>
        </BarActions>
      </ListToolbar>
      {rows.length ? (
        <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="pl-3">Client</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>State</TableHead>
              <TableHead>Changed</TableHead>
              <TableHead className="pr-5 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pages.shown.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="max-w-80 truncate pl-3">
                  <Link href={`/proposals/${p.id}`} className="font-medium hover:underline">
                    {p.title}
                  </Link>
                </TableCell>
                <TableCell>{PROPOSAL_TYPE_LABELS[p.type]}</TableCell>
                <TableCell>
                  <Badge variant={p.readyAt ? "default" : "outline"}>{p.readyAt ? "Ready" : "Draft"}</Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">{shortDate(p.updatedAt)}</TableCell>
                <TableCell className="py-1 pr-2 text-right">
                  <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => pdf(p)}>
                    {busy === p.id ? "Making PDF" : "PDF"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setRemove(p)}>
                    Delete
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        </div>
      ) : (
        <p className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">{proposals.length ? "No proposal matches these filters." : "No proposals yet."}</p>
      )}
      {rows.length > 0 && <ListPagination pages={pages} noun={["proposal", "proposals"]} />}
      <ConfirmDialog
        open={!!remove}
        onOpenChange={() => setRemove(null)}
        title={`Delete the proposal for ${remove?.title}?`}
        description="This cannot be undone. The audit it was made from stays."
        confirmLabel="Delete"
        onConfirm={async () => {
          if (await attempt(() => call(`/api/proposals/${remove!.id}`, { method: "DELETE" }), "Deleted.")) {
            setRemove(null)
            router.refresh()
          }
        }}
      />
    </div>
  )
}
