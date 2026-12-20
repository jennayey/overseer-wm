"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Check, Download, EyeOff, ExternalLink, GitCompare, Link2, RotateCcw } from "lucide-react"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@overseer/ui/accordion"
import { Badge } from "@overseer/ui/badge"
import { Button } from "@overseer/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@overseer/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@overseer/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@overseer/ui/tabs"
import { FixTrackerBar, IssueTracker, STATE_LABEL } from "@/components/fix-tracker"
import { StyleAudit } from "@/components/style-audit"
import { BASE_PATH } from "@/lib/base-path"
import { exportCsv, exportJson } from "@/lib/export"
import { type Tracker, type TrackerState, useFixTracker } from "@/lib/fix-tracker"
import { addIgnoreWords, useIgnoreWords } from "@/lib/ignore-words"
import { modeLabel, type SaveStatus } from "@/lib/saved-scans"
import type { Category, Report, ReportIssue, Severity } from "@/lib/types"
import { cn } from "@overseer/ui/utils"

const SEVERITIES: Severity[] = ["critical", "warning", "info"]
const TRACKER_STATES: TrackerState[] = ["open", "marked_fixed", "verified", "still_broken", "ignored"]
const CATEGORIES: { id: Category; label: string }[] = [
  { id: "links", label: "Links & buttons" },
  { id: "content", label: "Typos" },
  { id: "style", label: "Style" },
  { id: "accessibility", label: "Accessibility" },
  { id: "seo", label: "SEO" },
  { id: "errors", label: "Errors" },
]

export function SeverityBadge({ severity }: { severity: Severity }) {
  const variant = severity === "critical" ? "default" : severity === "warning" ? "outline" : "secondary"
  return (
    <Badge variant={variant} className="capitalize">
      {severity}
    </Badge>
  )
}

export function ReportView({
  report,
  onNew,
  saved,
}: {
  report: Report
  onNew: () => void
  saved?: SaveStatus
}) {
  const [severities, setSeverities] = useState<Set<Severity>>(new Set(SEVERITIES))
  const [categories, setCategories] = useState<Set<Category>>(new Set(CATEGORIES.map((c) => c.id)))
  // Ignored issues are hidden until someone asks to see them.
  const [states, setStates] = useState<Set<TrackerState>>(new Set(TRACKER_STATES.filter((s) => s !== "ignored")))
  const tracker = useFixTracker(report, saved === "saved")

  const savedIgnore = useIgnoreWords()
  const ignored = useMemo(() => new Set(savedIgnore.map((w) => w.toLowerCase())), [savedIgnore])
  const ignoreWord = (word: string) => addIgnoreWords([word])

  // Typos for words on the ignore list are hidden right away, without a rescan.
  const issues = useMemo(
    () => report.issues.filter((i) => !i.word || !ignored.has(i.word.toLowerCase())),
    [report, ignored],
  )
  const hiddenTypos = report.issues.length - issues.length

  const counts = useMemo(() => {
    const c = { critical: 0, warning: 0, info: 0 }
    for (const i of issues) c[i.severity]++
    return c
  }, [issues])

  const filtered = issues.filter(
    (i) =>
      severities.has(i.severity) &&
      categories.has(i.category) &&
      (!tracker.enabled || states.has(tracker.stateOf(i))),
  )
  const stateCounts = useMemo(() => {
    const c: Record<TrackerState, number> = { open: 0, marked_fixed: 0, verified: 0, still_broken: 0, ignored: 0 }
    for (const i of issues) c[tracker.stateOf(i)]++
    return c
  }, [issues, tracker])

  const groups = useMemo(() => {
    const map = new Map<string, ReportIssue[]>()
    for (const i of filtered) {
      const key = `${i.rule}|${i.title}`
      map.set(key, [...(map.get(key) ?? []), i])
    }
    return Array.from(map.values())
  }, [filtered])

  const toggle = <T,>(set: Set<T>, value: T, update: (s: Set<T>) => void) => {
    const next = new Set(set)
    if (next.has(value)) next.delete(value)
    else next.add(value)
    update(next)
  }

  const brokenLinks = report.links.filter((l) => !l.ok).length
  const failedPages = report.pages.filter((p) => p.error)
  const allFailed = failedPages.length === report.pages.length

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl font-semibold tracking-tight">Report</h2>
          <a
            href={report.options.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline"
          >
            {report.options.url}
            <ExternalLink className="size-3" />
          </a>
          <p className="text-xs text-muted-foreground">
            {modeLabel(report.options.mode)} ·{" "}
            {new Date(report.finishedAt).toLocaleString()}
            {saved && <SaveNote saved={saved} />}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {saved === "saved" && (
            <>
              <CopyLinkButton id={report.id} />
              <Button variant="outline" size="sm" asChild>
                <Link href={`/compare?b=${encodeURIComponent(report.id)}`}>
                  <GitCompare />
                  Compare
                </Link>
              </Button>
            </>
          )}
          <Button variant="outline" size="sm" onClick={() => exportCsv(report)}>
            <Download />
            CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => exportJson(report)}>
            <Download />
            JSON
          </Button>
          <Button size="sm" onClick={onNew}>
            <RotateCcw />
            New scan
          </Button>
        </div>
      </div>

      {failedPages.length > 0 && (
        <Card className="border-foreground">
          <CardHeader>
            <CardTitle className="text-base">
              {allFailed
                ? "The page couldn't be scanned"
                : `${failedPages.length} of ${report.pages.length} pages couldn't be scanned`}
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 text-sm">
            {failedPages.slice(0, 5).map((p) => (
              <div key={p.url} className="grid gap-1">
                <span className="font-medium break-all">{p.url}</span>
                <code className="rounded bg-muted px-2 py-1 font-mono text-xs break-all whitespace-pre-wrap">
                  {p.error}
                </code>
              </div>
            ))}
            {failedPages.length > 5 && (
              <p className="text-muted-foreground">And {failedPages.length - 5} more. See the Pages tab.</p>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Score" value={allFailed ? "n/a" : `${report.score}`} suffix={allFailed ? undefined : "/100"} strong />
        <Stat label="Critical" value={counts.critical} />
        <Stat label="Warnings" value={counts.warning} />
        <Stat label="Info" value={counts.info} />
        <Stat label="Pages scanned" value={report.pages.length} />
        <Stat label="Broken links" value={brokenLinks} suffix={` / ${report.links.length}`} />
      </div>

      <Tabs defaultValue="issues">
        <TabsList>
          <TabsTrigger value="issues">Issues ({issues.length})</TabsTrigger>
          <TabsTrigger value="pages">Pages ({report.pages.length})</TabsTrigger>
          <TabsTrigger value="style">Style audit</TabsTrigger>
        </TabsList>

        <TabsContent value="issues" className="grid gap-4 pt-2">
          {tracker.enabled && <FixTrackerBar tracker={tracker} />}
          {tracker.enabled && (
            <div className="flex flex-wrap gap-2">
              {TRACKER_STATES.map((st) => (
                <FilterChip key={st} active={states.has(st)} onClick={() => toggle(states, st, setStates)}>
                  {STATE_LABEL[st]} {stateCounts[st]}
                </FilterChip>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {SEVERITIES.map((s) => (
              <FilterChip key={s} active={severities.has(s)} onClick={() => toggle(severities, s, setSeverities)}>
                <span className="capitalize">{s}</span> {counts[s]}
              </FilterChip>
            ))}
            <span className="mx-1 w-px self-stretch bg-border" />
            {CATEGORIES.map((c) => (
              <FilterChip key={c.id} active={categories.has(c.id)} onClick={() => toggle(categories, c.id, setCategories)}>
                {c.label} {issues.filter((i) => i.category === c.id).length}
              </FilterChip>
            ))}
          </div>

          {hiddenTypos > 0 && (
            <p className="text-xs text-muted-foreground">
              {hiddenTypos} {hiddenTypos === 1 ? "typo is" : "typos are"} hidden because the word is on your ignore list.
            </p>
          )}

          {groups.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center text-muted-foreground">
                No issues match these filters.
              </CardContent>
            </Card>
          ) : (
            <Accordion type="multiple" className="rounded-lg border px-4">
              {groups.map((items) => {
                const first = items[0]
                const pages = new Set(items.flatMap((i) => i.pages)).size
                const fixedCount = items.filter((i) => ["marked_fixed", "verified"].includes(tracker.stateOf(i))).length
                return (
                  <AccordionItem key={first.rule + first.title} value={first.rule + first.title}>
                    <AccordionTrigger className="hover:no-underline">
                      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                        <SeverityBadge severity={first.severity} />
                        <span className="font-medium">{first.title}</span>
                        <span className="text-sm font-normal text-muted-foreground">
                          {items.length} {items.length === 1 ? "instance" : "instances"}
                          {pages > 0 && ` on ${pages} ${pages === 1 ? "page" : "pages"}`}
                        </span>
                        {tracker.enabled && fixedCount > 0 && (
                          <span className="text-sm font-normal">
                            · {fixedCount} of {items.length} fixed
                          </span>
                        )}
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <ul className="grid gap-3">
                        {items.slice(0, 100).map((issue) => (
                          <IssueRow key={issue.id} issue={issue} onIgnoreWord={ignoreWord} tracker={tracker} />
                        ))}
                        {items.length > 100 && (
                          <li className="text-sm text-muted-foreground">
                            {items.length - 100} more. Export CSV to see all.
                          </li>
                        )}
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                )
              })}
            </Accordion>
          )}
        </TabsContent>

        <TabsContent value="pages" className="pt-2">
          <PagesTable report={report} />
        </TabsContent>

        <TabsContent value="style" className="pt-2">
          <StyleAudit styles={report.styles} />
        </TabsContent>
      </Tabs>
    </div>
  )
}

function SaveNote({ saved }: { saved: SaveStatus }) {
  const text = {
    saving: "Saving to history…",
    saved: "Saved to team history",
    local: "Saved in this browser only (no database connected)",
    error: "Couldn't save to team history",
  }[saved]
  return <> · {text}</>
}

function CopyLinkButton({ id }: { id: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={async () => {
        await navigator.clipboard.writeText(`${window.location.origin}${BASE_PATH}/scans/${encodeURIComponent(id)}`)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }}
    >
      {copied ? <Check /> : <Link2 />}
      {copied ? "Copied" : "Copy link"}
    </Button>
  )
}

function Stat({
  label,
  value,
  suffix,
  strong,
}: {
  label: string
  value: number | string
  suffix?: string
  strong?: boolean
}) {
  return (
    <Card className={cn("gap-1 py-4", strong && "bg-primary text-primary-foreground")}>
      <CardHeader className="px-4">
        <CardTitle className={cn("text-xs font-normal", strong ? "opacity-70" : "text-muted-foreground")}>
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 text-2xl font-semibold tabular-nums">
        {value}
        {suffix && <span className="text-sm font-normal opacity-60">{suffix}</span>}
      </CardContent>
    </Card>
  )
}

function FilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant={active ? "default" : "outline"}
      onClick={onClick}
      aria-pressed={active}
      className="h-7 rounded-full px-3 text-xs"
    >
      {children}
    </Button>
  )
}

function IssueRow({
  issue,
  onIgnoreWord,
  tracker,
}: {
  issue: ReportIssue
  onIgnoreWord: (word: string) => void
  tracker: Tracker
}) {
  return (
    <li className="grid gap-2 rounded-md border p-3 text-sm">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0">{issue.message}</p>
        {issue.word && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 shrink-0 px-2 text-xs"
            onClick={() => onIgnoreWord(issue.word!)}
            title={`Add "${issue.word}" to the spell check ignore list`}
          >
            <EyeOff />
            Ignore word
          </Button>
        )}
      </div>
      {issue.selector && (
        <code className="w-fit max-w-full truncate rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
          {issue.selector}
        </code>
      )}
      {issue.snippet && (
        <pre className="max-h-32 overflow-auto rounded bg-muted p-2 font-mono text-xs whitespace-pre-wrap break-all">
          {issue.snippet}
        </pre>
      )}
      {issue.fix && (
        <p className="text-muted-foreground">
          <span className="font-medium text-foreground">Fix: </span>
          {issue.fix.startsWith("See http") ? (
            <a href={issue.fix.slice(4)} target="_blank" rel="noreferrer" className="underline">
              how to fix this
            </a>
          ) : (
            issue.fix
          )}
        </p>
      )}
      {issue.pages.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {issue.pages.slice(0, 8).map((p) => (
            <a key={p} href={p} target="_blank" rel="noreferrer">
              <Badge variant="secondary" className="max-w-72 truncate font-normal">
                {shortUrl(p)}
              </Badge>
            </a>
          ))}
          {issue.pages.length > 8 && (
            <Badge variant="secondary" className="font-normal">
              +{issue.pages.length - 8} more
            </Badge>
          )}
        </div>
      )}
      {tracker.enabled && <IssueTracker issue={issue} tracker={tracker} />}
    </li>
  )
}

function PagesTable({ report }: { report: Report }) {
  const [open, setOpen] = useState<string | null>(null)
  const perPage = useMemo(() => {
    const map = new Map<string, { critical: number; warning: number; info: number }>()
    for (const i of report.issues) {
      for (const p of i.pages) {
        const c = map.get(p) ?? { critical: 0, warning: 0, info: 0 }
        c[i.severity]++
        map.set(p, c)
      }
    }
    return map
  }, [report])

  return (
    <div className="rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Page</TableHead>
            <TableHead className="w-20">Status</TableHead>
            <TableHead className="w-20 text-right">Critical</TableHead>
            <TableHead className="w-20 text-right">Warnings</TableHead>
            <TableHead className="w-20 text-right">Info</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {report.pages.map((p) => {
            const c = perPage.get(p.url) ?? { critical: 0, warning: 0, info: 0 }
            const isOpen = open === p.url
            return [
              <TableRow
                key={p.url}
                className="cursor-pointer"
                onClick={() => setOpen(isOpen ? null : p.url)}
              >
                <TableCell className="max-w-0">
                  <p className="truncate font-medium">{p.title || "(no title)"}</p>
                  <p className="truncate text-xs text-muted-foreground">{p.url}</p>
                </TableCell>
                <TableCell className="tabular-nums">{p.status ?? "n/a"}</TableCell>
                <TableCell className="text-right tabular-nums">{c.critical}</TableCell>
                <TableCell className="text-right tabular-nums">{c.warning}</TableCell>
                <TableCell className="text-right tabular-nums">{c.info}</TableCell>
              </TableRow>,
              isOpen && (
                <TableRow key={`${p.url}-detail`} className="hover:bg-transparent">
                  <TableCell colSpan={5} className="whitespace-normal">
                    <div className="grid gap-4 py-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                      {p.screenshot ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.screenshot} alt={`Screenshot of ${p.url}`} className="rounded border" />
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          {p.error ?? "Screenshots aren't kept for saved scans."}
                        </p>
                      )}
                      <ul className="grid content-start gap-2 text-sm">
                        {report.issues
                          .filter((i) => i.pages.includes(p.url))
                          .slice(0, 30)
                          .map((i) => (
                            <li key={i.id} className="flex gap-2">
                              <SeverityBadge severity={i.severity} />
                              <span className="min-w-0">
                                <span className="font-medium">{i.title}.</span>{" "}
                                <span className="text-muted-foreground">{i.message}</span>
                              </span>
                            </li>
                          ))}
                      </ul>
                    </div>
                  </TableCell>
                </TableRow>
              ),
            ]
          })}
        </TableBody>
      </Table>
    </div>
  )
}

function shortUrl(u: string) {
  try {
    const url = new URL(u)
    return url.pathname === "/" ? url.host : url.pathname + url.search
  } catch {
    return u
  }
}
