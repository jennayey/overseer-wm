"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { downloadBlob } from "@overseer/reports/export"
import { Badge } from "@overseer/ui/badge"
import { Button } from "@overseer/ui/button"
import { ConfirmDialog } from "@overseer/ui/confirm-dialog"
import { Input } from "@overseer/ui/input"
import { Select } from "@overseer/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@overseer/ui/table"
import { attempt, call, fetchFile, shortDate } from "@/lib/client"
import { PROPOSAL_TYPE_LABELS, type ProposalType } from "@/lib/proposals/types"
import type { ProposalRow } from "@/lib/server/store"

export function ProposalList({ proposals }: { proposals: ProposalRow[] }) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [type, setType] = useState("")
  const [ready, setReady] = useState("")
  const [busy, setBusy] = useState("")
  const [remove, setRemove] = useState<ProposalRow | null>(null)
  const rows = proposals.filter((p) => p.title.toLowerCase().includes(search.trim().toLowerCase()) && (!type || p.type === type) && (!ready || (ready === "ready") === !!p.readyAt))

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
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Input type="search" aria-label="Search proposals" placeholder="Search proposals" value={search} onChange={(e) => setSearch(e.target.value)} className="w-56" />
        <Select aria-label="Type" value={type} onChange={(e) => setType(e.target.value)} className="w-52">
          <option value="">All types</option>
          {Object.entries(PROPOSAL_TYPE_LABELS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
        <Select aria-label="Ready" value={ready} onChange={(e) => setReady(e.target.value)} className="w-36">
          <option value="">Any state</option>
          <option value="ready">Ready</option>
          <option value="draft">Draft</option>
        </Select>
        <span className="flex-1" />
        <Button variant="outline" disabled={!!busy} onClick={() => create("website")}>
          New website proposal
        </Button>
        <Button variant="outline" disabled={!!busy} onClick={() => create("ads")}>
          New paid ads proposal
        </Button>
      </div>
      {rows.length ? (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Client</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>State</TableHead>
              <TableHead>Changed</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((p) => (
              <TableRow key={p.id}>
                <TableCell className="max-w-80 truncate">
                  <Link href={`/proposals/${p.id}`} className="font-medium hover:underline">
                    {p.title}
                  </Link>
                </TableCell>
                <TableCell>{PROPOSAL_TYPE_LABELS[p.type]}</TableCell>
                <TableCell>
                  <Badge variant={p.readyAt ? "default" : "outline"}>{p.readyAt ? "Ready" : "Draft"}</Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">{shortDate(p.updatedAt)}</TableCell>
                <TableCell className="text-right">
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
      ) : (
        <p className="rounded-xl border border-dashed py-12 text-center text-sm text-muted-foreground">{proposals.length ? "No proposal matches these filters." : "No proposals yet."}</p>
      )}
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
