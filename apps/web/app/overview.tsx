"use client"

import { type ReactNode, useCallback, useEffect, useState } from "react"
import { ChevronRight, RefreshCw } from "lucide-react"
import { Badge } from "@overseer/ui/badge"
import { Button } from "@overseer/ui/button"
import { CountBadge } from "@overseer/ui/count-badge"
import { Progress } from "@overseer/ui/progress"
import { BarActions } from "@overseer/ui/suite-header"
import { cn } from "@overseer/ui/utils"
import { type Answers, attention, plural, projectsByDate, recentScans, type Tool, TOOLS } from "./overview-data"

/** Every tool answers for itself on the shared domain, so one slow or broken tool never blocks the others. */
const SOURCES: Record<Tool, string> = {
  dashboard: "/dashboard/api/dashboard",
  seekr: "/seekr/api/scans?limit=500",
  supertool: "/supertool/api/overview",
}
const IDS = Object.keys(SOURCES) as Tool[]
const SHORT = 8

export function Overview() {
  const [answers, setAnswers] = useState<Answers>({})
  const [failed, setFailed] = useState<Tool[]>([])
  const [waiting, setWaiting] = useState<Tool[]>(IDS)

  const load = useCallback(() => {
    for (const id of IDS)
      fetch(SOURCES[id], { signal: AbortSignal.timeout(45_000) })
        .then(async (res) => {
          if (!res.ok) throw new Error(String(res.status))
          const data = await res.json()
          setAnswers((a) => ({ ...a, [id]: data }))
          setFailed((f) => f.filter((x) => x !== id))
        })
        .catch(() => setFailed((f) => [...f.filter((x) => x !== id), id]))
        .finally(() => setWaiting((w) => w.filter((x) => x !== id)))
  }, [])
  useEffect(load, [load])

  const { dashboard, seekr, supertool } = answers
  const projects = dashboard && projectsByDate(dashboard)
  const rows = attention(answers)
  const drafts = supertool?.proposals.filter((p) => !p.readyAt).length
  const scans = recentScans(answers)
  const people = dashboard?.workload.filter((w) => w.openTasks > 0).sort((a, b) => b.openTasks - a.openTasks)
  const busiest = people?.[0]?.openTasks ?? 1
  const state = (...ids: Tool[]) => (ids.some((id) => waiting.includes(id)) ? "Loading…" : "")

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <BarActions>
        <Button variant="outline" size="sm" disabled={waiting.length > 0} onClick={() => { setWaiting(IDS); load() }}>
          <RefreshCw />
          {waiting.length ? "Loading..." : "Refresh"}
        </Button>
      </BarActions>
      {failed.length > 0 && !waiting.length && (
        <p role="alert" className="rounded-lg border bg-card px-3 py-2 text-sm font-medium">
          No answer from: {failed.map((id) => TOOLS[id]).join(", ")}. {failed.length > 1 ? "Their" : "Its"} part is missing here. Try Refresh.
        </p>
      )}

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-4">
        <Stat label="Active projects" value={projects?.filter((p) => p.status === "active").length} href="/dashboard" />
        <Stat label="Open tasks" value={projects?.reduce((n, p) => n + p.total - p.done, 0)} href="/dashboard/workload" />
        <Stat label="Scans this week" value={seekr && supertool && scans.filter((s) => Date.now() - Date.parse(s.at) < 7 * 864e5).length} href="#recent-scans" />
        <Stat label="Draft proposals" value={drafts} href="/supertool/proposals" />
      </dl>

      <Attention rows={rows} state={state(...IDS)} />

      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title="Projects" href="/dashboard" link="All clients">
          <List empty={state("dashboard") || "No active projects."}>
            {projects?.slice(0, SHORT).map((p) => (
              <Row key={p.id} href={`/dashboard/projects/${p.id}`}>
                <span className="min-w-0 flex-1 truncate">
                  <span className="font-medium">{p.name}</span> <span className="text-muted-foreground">{p.client}</span>
                </span>
                <Progress value={p.percent} aria-label={`${p.percent}% done`} className="hidden h-1.5 w-20 shrink-0 sm:block" />
                <span className="w-9 shrink-0 text-right tabular-nums">{p.percent}%</span>
                <span className="w-20 shrink-0 text-right text-muted-foreground">{p.dueDate ? day(`${p.dueDate}T00:00`) : "No date"}</span>
              </Row>
            ))}
          </List>
        </Panel>

        <Panel title="Open tasks by person" href="/dashboard/workload" link="Workload">
          <List empty={state("dashboard") || "No open tasks."}>
            {people?.slice(0, SHORT).map((w) => (
              <li key={w.name} className="flex min-h-9 items-center gap-3 px-4 text-sm">
                <span className="w-24 shrink-0 truncate font-medium">{w.name}</span>
                <Progress value={(w.openTasks / busiest) * 100} aria-hidden className="h-1.5 flex-1" />
                <span className="w-6 shrink-0 text-right tabular-nums">{w.openTasks}</span>
                <span className="w-20 shrink-0 text-right text-muted-foreground">{plural(w.activeProjects, "project")}</span>
              </li>
            ))}
          </List>
        </Panel>
      </div>

      <Panel id="recent-scans" title="Recent scans" href="/seekr" link={TOOLS.seekr} more={{ href: "/supertool", link: TOOLS.supertool }}>
        <List empty={state("seekr", "supertool") || "No scans yet."}>
          {scans.slice(0, SHORT).map((s) => (
            <Row key={s.href} href={s.href}>
              <span className="min-w-0 flex-1 truncate font-medium">{s.site}</span>
              <span className="shrink-0 text-muted-foreground max-sm:hidden">{TOOLS[s.tool]}</span>
              <span className="shrink-0 text-right sm:w-32">{s.result}</span>
              <span className="w-14 shrink-0 text-right text-muted-foreground">{day(s.at)}</span>
            </Row>
          ))}
        </List>
      </Panel>
    </div>
  )
}

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" })

function Stat({ label, value, href }: { label: string; value?: number; href: string }) {
  return (
    <a href={href} className="grid gap-0.5 bg-card px-4 py-3 outline-none hover:bg-accent focus-visible:bg-accent">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-xl font-semibold tracking-tight tabular-nums">{value ?? "-"}</dd>
    </a>
  )
}

/** The same tabs as a project's task lists: a badge with the count, and none at 0. */
function Attention({ rows, state }: { rows: ReturnType<typeof attention>; state: string }) {
  const [tab, setTab] = useState<Tool | "all">("all")
  const [all, setAll] = useState(false)
  const shown = rows.filter((r) => tab === "all" || r.tool === tab)
  return (
    <section aria-labelledby="attention" className="overflow-hidden rounded-lg border bg-card">
      <div className="flex items-center gap-x-6 border-b px-4 max-sm:flex-col max-sm:items-start">
        <h2 id="attention" className="shrink-0 text-sm font-semibold max-sm:pt-3">Needs attention</h2>
        <div role="group" aria-label="Tool" className="flex max-w-full gap-4 overflow-x-auto">
          {(["all", ...IDS] as const).map((id) => {
            const on = id === tab
            const count = id === "all" ? rows.length : rows.filter((r) => r.tool === id).length
            return (
              <button
                key={id}
                type="button"
                aria-pressed={on}
                onClick={() => setTab(id)}
                className={cn(
                  "flex h-10 shrink-0 items-center gap-1.5 border-b-2 text-sm font-medium outline-none focus-visible:bg-accent",
                  on ? "border-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {id === "all" ? "All" : TOOLS[id]}
                <CountBadge count={count} active={on} />
              </button>
            )
          })}
        </div>
      </div>
      <List empty={state || "Nothing needs attention right now."}>
        {(all ? shown : shown.slice(0, SHORT)).map((r) => (
          <Row key={r.tool + r.href + r.why} href={r.href}>
            <span className="w-26 shrink-0"><Badge variant={r.urgent ? "default" : "secondary"}>{r.why}</Badge></span>
            <span className="min-w-0 flex-1 truncate">
              <span className="font-medium">{r.title}</span> <span className="text-muted-foreground">{r.detail}</span>
            </span>
            <span className="shrink-0 text-muted-foreground max-sm:hidden">{TOOLS[r.tool]}</span>
            <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
          </Row>
        ))}
      </List>
      {shown.length > SHORT && (
        <div className="border-t px-2 py-1">
          <Button variant="ghost" size="sm" onClick={() => setAll(!all)}>{all ? "Show less" : `Show all ${shown.length}`}</Button>
        </div>
      )}
    </section>
  )
}

function Panel({ id, title, href, link, more, children }: { id?: string; title: string; href: string; link: string; more?: { href: string; link: string }; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-14 overflow-hidden rounded-lg border bg-card">
      <div className="flex h-10 items-center gap-4 border-b px-4 text-sm">
        <h2 className="flex-1 font-semibold">{title}</h2>
        {[{ href, link }, ...(more ? [more] : [])].map((l) => (
          <a key={l.href} href={l.href} className="text-muted-foreground hover:text-foreground hover:underline">{l.link}</a>
        ))}
      </div>
      {children}
    </section>
  )
}

function List({ empty, children }: { empty: string; children: ReactNode }) {
  const none = !children || (Array.isArray(children) && !children.length)
  return none ? <p className="px-4 py-6 text-sm text-muted-foreground">{empty}</p> : <ul className="divide-y">{children}</ul>
}

/** A plain link: the page belongs to another app. */
const Row = ({ href, children }: { href: string; children: ReactNode }) => (
  <li>
    <a href={href} className="flex min-h-9 items-center gap-3 px-4 py-1.5 text-sm outline-none hover:bg-accent focus-visible:bg-accent">{children}</a>
  </li>
)
