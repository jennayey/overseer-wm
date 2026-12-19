"use client"

import Link from "next/link"
import { SeverityBadge } from "@/components/report-view"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { Comparison } from "@/lib/compare"
import type { ScanSummary } from "@/lib/saved-scans"
import type { ReportIssue, Severity } from "@/lib/types"
import { cn } from "@/lib/utils"

const SEVERITIES: Severity[] = ["critical", "warning", "info"]

export function CompareView({
  comparison: c,
  options,
  onPick,
}: {
  comparison: Comparison
  options: ScanSummary[]
  onPick: (beforeId: string, afterId: string) => void
}) {
  const change = c.scoreChange
  return (
    <div className="grid gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Compare scans</h1>
        <p className="text-sm text-muted-foreground break-all">{c.after.options.url}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <ScanPicker
          label="Before"
          value={c.before.id}
          options={options}
          onChange={(id) => onPick(id, c.after.id)}
        />
        <ScanPicker
          label="After"
          value={c.after.id}
          options={options}
          onChange={(id) => onPick(c.before.id, id)}
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card className="gap-1 bg-primary py-4 text-primary-foreground">
          <CardHeader className="px-4">
            <CardTitle className="text-xs font-normal opacity-70">Score</CardTitle>
          </CardHeader>
          <CardContent className="px-4 text-2xl font-semibold tabular-nums">
            {c.before.score} → {c.after.score}
            <span className="ml-2 text-sm font-normal opacity-70">
              {change > 0 ? `+${change}` : change}
            </span>
          </CardContent>
        </Card>
        <Stat label="Fixed" value={c.fixed.length} />
        <Stat label="New" value={c.added.length} />
        <Stat label="Still open" value={c.remaining.length} />
      </div>

      <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
        {SEVERITIES.map((s) => (
          <span key={s}>
            <span className="capitalize">{s}</span>: {c.severity[s].before} → {c.severity[s].after}
          </span>
        ))}
      </div>

      <Tabs defaultValue={c.fixed.length ? "fixed" : "new"}>
        <TabsList>
          <TabsTrigger value="fixed">Fixed ({c.fixed.length})</TabsTrigger>
          <TabsTrigger value="new">New ({c.added.length})</TabsTrigger>
          <TabsTrigger value="remaining">Still open ({c.remaining.length})</TabsTrigger>
          {c.notRechecked.length > 0 && (
            <TabsTrigger value="unchecked">Not rechecked ({c.notRechecked.length})</TabsTrigger>
          )}
        </TabsList>
        <TabsContent value="fixed" className="pt-2">
          <IssueList issues={c.fixed} empty="Nothing from the earlier scan was fixed yet." />
        </TabsContent>
        <TabsContent value="new" className="pt-2">
          <IssueList issues={c.added} empty="No new issues. Nice." />
        </TabsContent>
        <TabsContent value="remaining" className="pt-2">
          <IssueList issues={c.remaining} empty="Nothing is left over from the earlier scan." />
        </TabsContent>
        <TabsContent value="unchecked" className="pt-2">
          <p className="pb-2 text-sm text-muted-foreground">
            These were found on pages the newer scan didn&apos;t visit, so they may or may not be fixed.
          </p>
          <IssueList issues={c.notRechecked} empty="" />
        </TabsContent>
      </Tabs>

      <p className="text-sm">
        <Link href={`/scans/${encodeURIComponent(c.after.id)}`} className="underline">
          Open the full newer report
        </Link>
      </p>
    </div>
  )
}

function ScanPicker({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: ScanSummary[]
  onChange: (id: string) => void
}) {
  return (
    <label className="grid gap-1.5 text-sm">
      <span className="font-medium">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {new Date(o.finishedAt).toLocaleString()} · score {o.score} · {o.issues} issues
          </option>
        ))}
        {!options.some((o) => o.id === value) && <option value={value}>Selected scan</option>}
      </select>
    </label>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <Card className="gap-1 py-4">
      <CardHeader className="px-4">
        <CardTitle className="text-xs font-normal text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent className="px-4 text-2xl font-semibold tabular-nums">{value}</CardContent>
    </Card>
  )
}

function IssueList({ issues, empty }: { issues: ReportIssue[]; empty: string }) {
  if (!issues.length) {
    return <p className="rounded-lg border py-8 text-center text-sm text-muted-foreground">{empty}</p>
  }
  return (
    <ul className="grid gap-2">
      {issues.slice(0, 300).map((i) => (
        <li key={i.id} className={cn("grid gap-1 rounded-md border p-3 text-sm")}>
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={i.severity} />
            <span className="font-medium">{i.title}</span>
          </div>
          <p className="text-muted-foreground">{i.message}</p>
          {i.pages.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {i.pages.slice(0, 5).map((p) => (
                <Badge key={p} variant="secondary" className="max-w-72 truncate font-normal">
                  {p.replace(/^https?:\/\//, "")}
                </Badge>
              ))}
              {i.pages.length > 5 && (
                <Badge variant="secondary" className="font-normal">+{i.pages.length - 5} more</Badge>
              )}
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}
