"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { Check, ChevronDown, Download, EyeOff, ExternalLink, GitCompare, Link2, Loader2 } from "lucide-react"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@overseer/ui/accordion"
import { Badge } from "@overseer/ui/badge"
import { Button } from "@overseer/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@overseer/ui/card"
import { BarActions } from "@overseer/ui/suite-header"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@overseer/ui/dropdown-menu"
import { toast } from "@overseer/ui/sonner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@overseer/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@overseer/ui/tabs"
import { FixTrackerBar, IssueTracker, STATE_LABEL } from "@/components/fix-tracker"
import { ProjectPanel, TaskBadge, TaskLine } from "@/components/project-panel"
import { SiteChecksView } from "@/components/site-checks"
import { StyleAudit } from "@/components/style-audit"
import { BASE_PATH } from "@overseer/seekr-kit/base-path.ts"
import { reportPdf } from "@/lib/drive-files"
import { exportBase, exportCsv, exportJson } from "@/lib/export"
import { type Tracker, type TrackerState, useFixTracker } from "@/lib/fix-tracker"
import { addIgnoreWords, useIgnoreWords } from "@overseer/seekr-kit/ignore-words.ts"
import { type Level, levelOf } from "@/lib/levels"
import { useProjectPanel } from "@/lib/project-panel"
import { problemKey } from "@/lib/qa"
import { modeLabel, type SaveStatus } from "@/lib/saved-scans"
import type { Category, Report, ReportIssue } from "@/lib/types"
import { downloadBlob } from "@overseer/reports/export"
import { ListToolbar } from "@overseer/reports/list-toolbar"
import { matchesSearch } from "@overseer/reports/selection"
import { cn } from "@overseer/ui/utils"

const LEVELS: Level[] = ["issue", "warning"]
const LEVEL_LABEL: Record<Level, string> = { issue: "Issues", warning: "Warnings" }
const TRACKER_STATES: TrackerState[] = ["open", "marked_fixed", "verified", "still_broken", "ignored"]
const CATEGORIES: { id: Category; label: string }[] = [
  { id: "links", label: "Links & buttons" },
  { id: "content", label: "Typos" },
  { id: "style", label: "Style" },
  { id: "accessibility", label: "Accessibility" },
  { id: "seo", label: "SEO" },
  { id: "errors", label: "Errors" },
]

const CATEGORY_TABS: { id: Category | "all"; label: string }[] = [{ id: "all", label: "All" }, ...CATEGORIES]
const NO_FILTERS = { state: "", level: "" }

/** Issue (counts toward the goal of 0) or warning (worth a look). */
export function LevelBadge({ issue }: { issue: Pick<ReportIssue, "rule" | "severity"> }) {
  const level = levelOf(issue)
  return <Badge variant={level === "issue" ? "default" : "outline"}>{level === "issue" ? "Issue" : "Warning"}</Badge>
}

export function ReportView({
  report,
  saved,
}: {
  report: Report
  saved?: SaveStatus
}) {
  const [query, setQuery] = useState("")
  const [filters, setFilters] = useState(NO_FILTERS)
  const [category, setCategory] = useState<Category | "all">("all")
  const tracker = useFixTracker(report, saved === "saved")

  const panel = useProjectPanel(report, saved === "saved", tracker.apply)

  const savedIgnore = useIgnoreWords()
  const ignored = useMemo(() => new Set(savedIgnore.map((w) => w.toLowerCase())), [savedIgnore])
  const ignoreWord = (word: string) => void addIgnoreWords([word])

  // Typos for words on the ignore list are hidden right away, without a rescan.
  const issues = useMemo(
    () => report.issues.filter((i) => !i.word || !ignored.has(i.word.toLowerCase())),
    [report, ignored],
  )
  const hiddenTypos = report.issues.length - issues.length

  const counts = useMemo(() => {
    const c: Record<Level, number> = { issue: 0, warning: 0 }
    for (const i of issues) c[levelOf(i)]++
    return c
  }, [issues])

  const inCategory = (i: ReportIssue) => category === "all" || i.category === category
  const inLevel = (i: ReportIssue) => !filters.level || levelOf(i) === filters.level
  // Ignored issues are hidden until someone picks that status.
  const inState = (i: ReportIssue) =>
    !tracker.enabled || (filters.state ? tracker.stateOf(i) === filters.state : tracker.stateOf(i) !== "ignored")
  const searched = issues.filter((i) => matchesSearch(i, query, (x) => [x.title, x.message, x.selector, x.snippet, ...x.pages]))
  // Each count says how many findings you get by picking that tab or option, with the other picks kept.
  const byTab = searched.filter((i) => inLevel(i) && inState(i))
  const byLevel = searched.filter((i) => inCategory(i) && inState(i))
  const byState = searched.filter((i) => inCategory(i) && inLevel(i))
  const filtered = byTab.filter(inCategory)

  const groups = useMemo(() => {
    const map = new Map<string, ReportIssue[]>()
    // Issues first, then warnings.
    const sorted = [...filtered].sort((a, b) => Number(levelOf(a) === "warning") - Number(levelOf(b) === "warning"))
    for (const i of sorted) {
      const key = problemKey(i)
      map.set(key, [...(map.get(key) ?? []), i])
    }
    return Array.from(map.values())
  }, [filtered])

  const brokenLinks = report.links.filter((l) => !l.ok).length
  const failedPages = report.pages.filter((p) => p.error)
  const allFailed = failedPages.length === report.pages.length
  const hasSite = !!report.site || report.pages.some((p) => p.seo)

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight">Report</h2>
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
        <BarActions>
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
          <DownloadMenu report={report} />
        </BarActions>
      </div>

      {saved === "saved" && <ProjectPanel report={report} panel={panel} issues={issues} stateOf={tracker.stateOf} />}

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

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Stat label="Issues (goal: 0)" value={allFailed ? "n/a" : counts.issue} strong />
        <Stat label="Warnings" value={allFailed ? "n/a" : counts.warning} />
        <Stat label="Pages scanned" value={report.pages.length} />
        <Stat label="Broken links" value={brokenLinks} suffix={` / ${report.links.length}`} />
      </div>

      <Tabs defaultValue="issues">
        <TabsList>
          <TabsTrigger value="issues">Findings ({issues.length})</TabsTrigger>
          {hasSite && <TabsTrigger value="site">Site checks</TabsTrigger>}
          <TabsTrigger value="pages">Pages ({report.pages.length})</TabsTrigger>
          <TabsTrigger value="style">Style audit</TabsTrigger>
        </TabsList>

        <TabsContent value="issues" className="grid grid-cols-[minmax(0,1fr)] gap-3 pt-1">
          {tracker.enabled && <FixTrackerBar tracker={tracker} />}
          <Tabs value={category} onValueChange={(v) => setCategory(v as Category | "all")} className="min-w-0 gap-3">
            <TabsList variant="line" aria-label="Finding categories" className="w-full justify-start gap-4 overflow-x-auto overflow-y-hidden border-b p-0">
              {CATEGORY_TABS.map((c) => {
                const count = c.id === "all" ? byTab.length : byTab.filter((i) => i.category === c.id).length
                return (
                  <TabsTrigger key={c.id} value={c.id} className="flex-none px-0.5 after:bottom-0!">
                    {c.label}
                    {count > 0 && (
                      <Badge variant={category === c.id ? "default" : "secondary"} className="px-1.5 tabular-nums">
                        {count}
                      </Badge>
                    )}
                  </TabsTrigger>
                )
              })}
            </TabsList>
            <TabsContent value={category} className="grid grid-cols-[minmax(0,1fr)] gap-3">
              <ListToolbar
                search={query}
                onSearch={setQuery}
                placeholder="Search Findings"
                filters={[
                  ...(tracker.enabled
                    ? [{
                        id: "state",
                        label: "Status",
                        value: filters.state,
                        any: "All except ignored",
                        options: TRACKER_STATES.map((st): [string, string] => [st, `${STATE_LABEL[st]} (${byState.filter((i) => tracker.stateOf(i) === st).length})`]),
                      }]
                    : []),
                  {
                    id: "level",
                    label: "Level",
                    value: filters.level,
                    options: LEVELS.map((l): [string, string] => [l, `${LEVEL_LABEL[l]} (${byLevel.filter((i) => levelOf(i) === l).length})`]),
                  },
                ]}
                onFilter={(id, value) => setFilters((f) => ({ ...f, [id]: value }))}
                onReset={() => setFilters(NO_FILTERS)}
              />

              {hiddenTypos > 0 && (
                <p className="text-xs text-muted-foreground">
                  {hiddenTypos} {hiddenTypos === 1 ? "typo is" : "typos are"} hidden because the word is on your ignore list.
                </p>
              )}

              {groups.length === 0 ? (
                <Card>
                  <CardContent className="py-10 text-center text-muted-foreground">
                    No findings match this search or these filters.
                  </CardContent>
                </Card>
              ) : (
                <Accordion type="multiple" className="rounded-lg border bg-card px-4">
                  {groups.map((items) => {
                    const first = items[0]
                    const pages = new Set(items.flatMap((i) => i.pages)).size
                    const fixedCount = items.filter((i) => ["marked_fixed", "verified"].includes(tracker.stateOf(i))).length
                    return (
                      <AccordionItem key={first.rule + first.title} value={first.rule + first.title}>
                        <AccordionTrigger className="hover:no-underline">
                          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                            <LevelBadge issue={first} />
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
                            <TaskBadge task={panel.taskOf(first)} />
                          </div>
                        </AccordionTrigger>
                        <AccordionContent>
                          <TaskLine task={panel.taskOf(first)} projectId={panel.scan.linked?.id} />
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
          </Tabs>
        </TabsContent>

        {hasSite && (
          <TabsContent value="site" className="pt-2">
            <SiteChecksView report={report} />
          </TabsContent>
        )}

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

/** The PDF is made on the server from the report, on request, and never stored. */
function DownloadMenu({ report }: { report: Report }) {
  const [busy, setBusy] = useState(false)
  const pdf = async () => {
    setBusy(true)
    try {
      downloadBlob(await reportPdf(report), `${exportBase(report)}.pdf`)
    } catch {
      toast.error("Couldn't make the PDF. Try again.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : <Download />}
          Download
          <ChevronDown />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={pdf}>PDF</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => exportCsv(report)}>CSV</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => exportJson(report)}>JSON</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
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
    <Card className={cn("gap-0.5 py-2.5", strong && "bg-primary text-primary-foreground")}>
      <CardHeader className="px-4">
        <CardTitle className={cn("text-xs font-normal", strong ? "opacity-70" : "text-muted-foreground")}>
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 text-xl font-semibold tabular-nums">
        {value}
        {suffix && <span className="text-sm font-normal opacity-60">{suffix}</span>}
      </CardContent>
    </Card>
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
    <li className="grid gap-2 rounded-md border bg-card p-3 text-sm">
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
    const map = new Map<string, Record<Level, number>>()
    for (const i of report.issues) {
      for (const p of i.pages) {
        const c = map.get(p) ?? { issue: 0, warning: 0 }
        c[levelOf(i)]++
        map.set(p, c)
      }
    }
    return map
  }, [report])

  return (
    <div className="rounded-lg border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Page</TableHead>
            <TableHead className="w-20">Status</TableHead>
            <TableHead className="w-20 text-right">Issues</TableHead>
            <TableHead className="w-24 text-right">Warnings</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {report.pages.map((p) => {
            const c = perPage.get(p.url) ?? { issue: 0, warning: 0 }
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
                <TableCell className="text-right tabular-nums">{c.issue}</TableCell>
                <TableCell className="text-right tabular-nums">{c.warning}</TableCell>
              </TableRow>,
              isOpen && (
                <TableRow key={`${p.url}-detail`} className="hover:bg-transparent">
                  <TableCell colSpan={4} className="whitespace-normal">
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
                              <LevelBadge issue={i} />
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
