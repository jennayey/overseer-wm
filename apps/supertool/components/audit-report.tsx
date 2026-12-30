"use client"

import { type ReactNode, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ChevronDown, Monitor, Smartphone } from "lucide-react"
import { addScanNote } from "@overseer/projects/client"
import { foundPlatform, switchNote } from "@overseer/projects/platform"
import { ProjectBar } from "@overseer/projects/project-bar"
import { type ScanProject, useScanProject } from "@overseer/projects/use-scan-project"
import { downloadCsv, downloadJson } from "@overseer/reports/export"
import { Badge } from "@overseer/ui/badge"
import { Button } from "@overseer/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@overseer/ui/card"
import { ConfirmDialog } from "@overseer/ui/confirm-dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@overseer/ui/dropdown-menu"
import { Label } from "@overseer/ui/label"
import { Progress } from "@overseer/ui/progress"
import { Select } from "@overseer/ui/select"
import { BarActions } from "@overseer/ui/suite-header"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@overseer/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@overseer/ui/tabs"
import { Textarea } from "@overseer/ui/textarea"
import { Tooltip } from "@overseer/ui/tooltip"
import { apiUrl } from "@overseer/supertool-kit/base-path.ts"
import { shownStatus, STATUS_LABELS } from "@/lib/audit/list"
import { checkGroups, resultWord } from "@/lib/audit/groups"
import { driveFiles } from "@/lib/audit/drive-files"
import { downloadProject } from "@/lib/audit/project-download"
import { auditJson, projectName, reportRows } from "@/lib/audit/project-files"
import { SCORE_CATEGORIES, tierOf } from "@/lib/audit/scoring"
import type { AuditData, PsiSide } from "@/lib/audit/types"
import { attempt, call, fetchFile, shortDate } from "@overseer/supertool-kit/client.ts"
import type { Audit } from "@/lib/server/store"
import { useDownloads } from "./download-provider"
import { useScans } from "./scan-provider"
import { PassBadge } from "./score"

type Named = { id: string; name: string }
type Shot = { pageUrl: string; viewport: "desktop" | "mobile"; createdAt: string }

export function AuditReport({ audit, shots, partners, industries }: { audit: Audit; shots: Shot[]; partners: Named[]; industries: Named[] }) {
  const router = useRouter()
  const scans = useScans()
  const downloads = useDownloads()
  const [busy, setBusy] = useState("")
  const [confirm, setConfirm] = useState(false)
  // Kept here, so the text is still there after a look at another tab.
  const [notes, setNotes] = useState(audit.notes)
  const a = audit.audit
  const project = useScanProject({ tool: "supertool", scanId: audit.id, url: audit.url, site: audit.host.replace(/^www\./, ""), enabled: true, files: a && (() => driveFiles(audit)) })
  const inTab = scans.active.has(audit.id)
  const status = inTab ? "running" : shownStatus(audit)

  async function run(name: string, work: () => Promise<unknown>, done?: string) {
    setBusy(name)
    const ok = await attempt(work, done)
    setBusy("")
    return ok
  }

  const rescan = () =>
    run("scan", async () => {
      await call("/api/audits/requeue", { body: { ids: [audit.id] } })
      scans.start([{ id: audit.id, host: audit.host }])
      router.refresh()
    })
  const openProposal = () =>
    run("proposal", async () => {
      const { id, isNew } = await call<{ id: string; isNew: boolean }>("/api/proposals", { body: { type: "audit", auditId: audit.id } })
      router.push(`/proposals/${id}${isNew ? "?new=1" : ""}`)
    })
  const download = (path: string, title: string, step: string, name?: string) =>
    downloads.start({
      key: path,
      title,
      step,
      work: async ({ signal }) => {
        const f = await fetchFile(path, signal)
        return { blob: f.blob, name: name ?? f.name }
      },
    })
  const pdf = `/api/audits/${audit.id}/pdf`
  const projectKey = `project ${audit.id}`
  const saveProject = () =>
    downloads.start({
      key: projectKey,
      title: `Downloading ${audit.host}`,
      step: "Opening the pages",
      work: async ({ signal, onStep }) => {
        const { blob, missing } = await downloadProject(audit, { signal, onStep })
        return { blob, name: `${projectName(audit)}.zip`, note: missing ? "Some files could not be saved. See not-saved.txt in the zip." : undefined }
      },
    })
  const patch = (body: object, done?: string) => attempt(() => call(`/api/audits/${audit.id}`, { method: "PATCH", body }).then(() => router.refresh()), done)

  const notesField = (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-2">
      <Label htmlFor="notes">Notes</Label>
      <Textarea id="notes" value={notes} rows={8} onChange={(e) => setNotes(e.target.value)} onBlur={() => notes !== audit.notes && patch({ notes }, "Notes saved.")} />
    </div>
  )

  return (
    <>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-sm:w-full">
          <h1 className="text-lg font-semibold tracking-tight wrap-anywhere">{audit.host.replace(/^www\./, "")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            <a href={audit.url} target="_blank" rel="noreferrer" className="underline underline-offset-4">
              {audit.url}
            </a>
            {" · "}
            {STATUS_LABELS[status]}
            {audit.finishedAt && ` · ${shortDate(audit.finishedAt)}`}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
            <Pick label="Partner" value={audit.partnerId} options={partners} none="No partner" onChange={(partnerId) => patch({ partnerId }, "Saved.")} />
            <Pick label="Industry" value={audit.industryId} options={industries} none="No industry" onChange={(industryId) => patch({ industryId }, "Saved. Scan again to use this industry's checks.")} />
            <ProjectBar scan={project} canSave={!!a && !inTab} />
          </div>
          {a && <CurrentPlatform names={a.platform} scan={project} />}
        </div>
        <BarActions>
          <Button size="sm" variant="ghost" onClick={() => setConfirm(true)}>
            Delete
          </Button>
          <Button size="sm" variant="outline" onClick={openProposal} disabled={!a || !!busy}>
            {audit.proposalId ? "Open proposal" : "Make proposal"}
          </Button>
          <Button size="sm" variant="outline" onClick={rescan} disabled={inTab || !!busy}>
            {audit.status === "queued" ? "Scan now" : "Scan again"}
          </Button>
          {a && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline">
                  Download
                  <ChevronDown />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem disabled={downloads.active.has(pdf)} onSelect={() => download(pdf, "Downloading the report", "Making the PDF", `${projectName(audit)}.pdf`)}>
                  PDF
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => downloadCsv(`${projectName(audit)}.csv`, reportRows(audit))}>CSV</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => downloadJson(`${projectName(audit)}.json`, auditJson(audit))}>JSON</DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem disabled={downloads.active.has(projectKey)} onSelect={saveProject}>
                  Download project
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </BarActions>
      </div>

      {status === "failed" && (
        <div role="alert" className="mb-3 rounded-lg border bg-card border-destructive/40 px-4 py-2 text-sm">
          <p className="font-medium">{audit.failLabel}</p>
          <p className="text-muted-foreground">{audit.failDetail}</p>
          {a && <p className="mt-1 text-muted-foreground">Below are the results of the last scan that worked.</p>}
        </div>
      )}
      {status === "interrupted" && <p className="mb-3 rounded-lg border bg-card px-4 py-2 text-sm">This scan was interrupted, probably because its browser tab was closed. Scan it again to finish.</p>}
      {!!a?.notes?.length && (
        <ul className="mb-3 rounded-lg border bg-card px-4 py-2 text-sm text-muted-foreground">
          {a.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}

      {a ? (
        <Tabs defaultValue="overview" className="gap-3">
          <TabsList className="max-w-full justify-start overflow-x-auto overflow-y-hidden">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="findings">Findings</TabsTrigger>
            <TabsTrigger value="pages">Pages</TabsTrigger>
            <TabsTrigger value="screenshots">Screenshots</TabsTrigger>
            <TabsTrigger value="technical">Technical</TabsTrigger>
            <TabsTrigger value="notes">Notes</TabsTrigger>
          </TabsList>
          <TabsContent value="overview">
            <Overview audit={audit} />
          </TabsContent>
          <TabsContent value="findings">
            <Findings a={a} />
          </TabsContent>
          <TabsContent value="pages">
            <Pages a={a} onDownload={(url, format) => download(`/api/audits/${audit.id}/page-file?format=${format}&page=${encodeURIComponent(url)}`, `Downloading ${new URL(url).pathname}`, "Opening the page")} />
          </TabsContent>
          <TabsContent value="screenshots">
            <Screenshots audit={audit} a={a} shots={shots} />
          </TabsContent>
          <TabsContent value="technical">
            <Technical a={a} />
          </TabsContent>
          <TabsContent value="notes">{notesField}</TabsContent>
        </Tabs>
      ) : (
        // Without results there are no tabs, so the notes show on their own.
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
          {status !== "failed" && <p className="rounded-xl border border-dashed py-12 text-center text-sm text-muted-foreground">{inTab ? "Scanning now. The results appear here when it finishes." : "This website has not been scanned yet."}</p>}
          {notesField}
        </div>
      )}

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`Delete the audit of ${audit.host}?`}
        description={`Its screenshots${audit.proposalId ? " and proposal" : ""} are deleted too. This cannot be undone.`}
        confirmLabel="Delete"
        onConfirm={async () => {
          if (await run("delete", () => call("/api/audits", { method: "DELETE", body: { ids: [audit.id] } }))) router.push("/")
        }}
      />
    </>
  )
}

function Pick({ label, value, options, none, onChange }: { label: string; value: string | null; options: Named[]; none: string; onChange: (v: string | null) => void }) {
  return (
    <div className="flex w-full items-center gap-2 max-sm:justify-between sm:w-auto">
      <Label htmlFor={label}>{label}</Label>
      <Select id={label} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)} className="w-44">
        <option value="">{none}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </Select>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

const SPEED: [string, string][] = [
  ["largestContentfulPaint", "Largest Contentful Paint"],
  ["firstContentfulPaint", "First Contentful Paint"],
  ["totalBlockingTime", "Total Blocking Time"],
  ["cumulativeLayoutShift", "Cumulative Layout Shift"],
  ["speedIndex", "Speed Index"],
]

function Overview({ audit }: { audit: Audit }) {
  const [show, setShow] = useState("all")
  const groups = checkGroups(audit)
  const total = audit.total ?? 0
  const tier = tierOf(total)
  const speeds: [string, PsiSide | null | undefined][] = [["Mobile", audit.speed?.mobile], ["Desktop", audit.speed?.desktop]]
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <div className="grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-2">
        <Section title={`Score: ${total} out of 20`}>
          <p className="mb-4 text-sm text-muted-foreground">
            {tier.label}. {tier.action}.
          </p>
          <dl className="grid grid-cols-[minmax(0,1fr)] gap-3">
            {SCORE_CATEGORIES.map((c) => {
              const points = audit.scores?.[c.key] ?? 0
              return (
                <div key={c.key} className="grid grid-cols-[minmax(0,1fr)_7rem_3rem] items-center gap-3 text-sm">
                  <dt title={c.hint}>{c.label}</dt>
                  <dd>
                    <Progress value={(points / c.max) * 100} aria-label={c.label} />
                  </dd>
                  <dd className="text-right tabular-nums">
                    {points}/{c.max}
                  </dd>
                </div>
              )
            })}
          </dl>
        </Section>
        <Section title="PageSpeed">
          {audit.speed ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead />
                  {speeds.map(([name]) => (
                    <TableHead key={name}>{name}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(["performance", "accessibility", "seo"] as const).map((k) => (
                  <TableRow key={k}>
                    <TableCell className="font-medium">{{ performance: "Performance", accessibility: "Accessibility", seo: "SEO" }[k]}</TableCell>
                    {speeds.map(([name, s]) => (
                      <TableCell key={name} className="font-medium tabular-nums">
                        {s?.scores?.[k] ?? "-"}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
                {SPEED.map(([k, label]) => (
                  <TableRow key={k}>
                    <TableCell>{label}</TableCell>
                    {speeds.map(([name, s]) => (
                      <TableCell key={name} className="tabular-nums">
                        {s?.metrics?.[k] ?? "-"}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <p className="text-sm text-muted-foreground">No PageSpeed results. Scan again to try once more.</p>
          )}
        </Section>
      </div>

      <div className="flex items-center gap-2">
        <Label htmlFor="show">Show checks</Label>
        <Select id="show" value={show} onChange={(e) => setShow(e.target.value)} className="w-36">
          <option value="all">All</option>
          <option value="Fail">Failed</option>
          <option value="Pass">Passed</option>
          <option value="Unsure">Unsure</option>
        </Select>
      </div>
      {groups.map((g) => {
        const rows = g.checks.filter(([, c]) => show === "all" || resultWord(c.pass) === show)
        if (!rows.length) return null
        return (
          <Section key={g.title} title={g.title}>
            <ul className="divide-y">
              {rows.map(([id, c]) => (
                <li key={id} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3 py-2 text-sm first:pt-0 last:pb-0">
                  <span>
                    <PassBadge pass={c.pass} />
                  </span>
                  <div>
                    <p className="font-medium">{c.label}</p>
                    <p className="text-muted-foreground wrap-anywhere">{c.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Section>
        )
      })}
    </div>
  )
}

function Findings({ a }: { a: AuditData }) {
  const [level, setLevel] = useState("")
  const [category, setCategory] = useState("")
  if (!a.findings) return <p className="text-sm text-muted-foreground">This audit comes from the original Supertool, which did not list findings. Scan again to get them.</p>
  if (!a.findings.length) return <p className="text-sm text-muted-foreground">Nothing found.</p>
  const categories = [...new Set(a.findings.map((f) => f.category))].sort()
  const rows = a.findings.filter((f) => (!level || f.severity === level) && (!category || f.category === category))
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="flex flex-wrap gap-2">
        <Select aria-label="Level" value={level} onChange={(e) => setLevel(e.target.value)} className="w-40">
          <option value="">All levels</option>
          <option value="critical">Critical</option>
          <option value="warning">Warning</option>
          <option value="info">Info</option>
        </Select>
        <Select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)} className="w-44">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c === "seo" ? "SEO" : c[0].toUpperCase() + c.slice(1)}
            </option>
          ))}
        </Select>
      </div>
      <ul className="divide-y rounded-lg border bg-card">
        {rows.map((f) => (
          <li key={f.rule} className="grid gap-1 px-4 py-2 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={f.severity === "critical" ? "destructive" : f.severity === "warning" ? "secondary" : "outline"}>{f.severity}</Badge>
              <span className="font-medium">{f.title}</span>
              <span className="text-muted-foreground">
                {f.pages.length} page{f.pages.length === 1 ? "" : "s"}
              </span>
            </div>
            <p className="text-muted-foreground wrap-anywhere">{f.message}</p>
            {f.fix && <p className="wrap-anywhere">Fix: {f.fix}</p>}
            <details className="text-muted-foreground">
              <summary className="cursor-pointer">Pages</summary>
              <ul className="mt-1 grid gap-0.5">
                {f.pages.map((p) => (
                  <li key={p} className="truncate">
                    {p}
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Pages({ a, onDownload }: { a: AuditData; onDownload: (url: string, format: "html" | "mhtml") => void }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <p className="text-sm text-muted-foreground">Downloads open the page again and save it as it is now. MHTML keeps the pictures and styles in one file.</p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Page</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Description</TableHead>
            <TableHead className="text-right">Download</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {a.results.map((p) => (
            <TableRow key={p.url}>
              <TableCell className="max-w-80">
                <p className="truncate font-medium">{p.title || "No title"}</p>
                <a href={p.url} target="_blank" rel="noreferrer" className="block truncate text-muted-foreground hover:underline">
                  {p.url}
                </a>
              </TableCell>
              <TableCell>{p.error ? <span title={p.error}>Failed</span> : (p.status ?? "-")}</TableCell>
              <TableCell className="max-w-72 truncate text-muted-foreground">{p.seo?.description || "Missing"}</TableCell>
              <TableCell className="text-right">
                <Button size="sm" variant="ghost" onClick={() => onDownload(p.url, "html")}>
                  HTML
                </Button>
                <Button size="sm" variant="ghost" onClick={() => onDownload(p.url, "mhtml")}>
                  MHTML
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function ViewportIcon({ viewport }: { viewport: "desktop" | "mobile" }) {
  const [Icon, name] = viewport === "mobile" ? [Smartphone, "Mobile"] : [Monitor, "Desktop"]
  return (
    <Tooltip text={name}>
      <span role="img" aria-label={name} tabIndex={0} className="shrink-0 rounded-sm text-muted-foreground outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <Icon aria-hidden className="size-4" />
      </span>
    </Tooltip>
  )
}

/** Says so while a picture loads or when it cannot be shown, so the box is never just empty. */
function ShotImage({ src, alt }: { src: string; alt: string }) {
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading")
  if (state === "failed") return <div className="flex h-56 items-center justify-center bg-muted text-sm text-muted-foreground">Could not load. Take it again.</div>
  return (
    <a href={src} target="_blank" rel="noreferrer" className="relative block h-56 bg-muted">
      {state === "loading" && <span className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">Loading</span>}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading="lazy" onLoad={() => setState("ready")} onError={() => setState("failed")} className="relative size-full object-cover object-top" />
    </a>
  )
}

function Screenshots({ audit, a, shots }: { audit: Audit; a: AuditData; shots: Shot[] }) {
  // A new time makes the browser load the new picture.
  const [taken, setTaken] = useState<Record<string, string>>(Object.fromEntries(shots.map((s) => [`${s.viewport} ${s.pageUrl}`, s.createdAt])))
  const [busy, setBusy] = useState("")
  const wanted: { url: string; viewport: "desktop" | "mobile" }[] = [
    { url: audit.url, viewport: "desktop" },
    { url: audit.url, viewport: "mobile" },
    ...a.results.filter((p) => p.url !== audit.url && !p.error).map((p) => ({ url: p.url, viewport: "desktop" as const })),
  ]
  async function take(url: string, viewport: "desktop" | "mobile") {
    const key = `${viewport} ${url}`
    setBusy(key)
    if (await attempt(() => call(`/api/audits/${audit.id}/screenshot`, { body: { page: url, viewport } }))) setTaken((t) => ({ ...t, [key]: new Date().toISOString() }))
    setBusy("")
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
      <p className="text-sm text-muted-foreground">Screenshots are deleted after 3 days to save space. You can take one again at any time.</p>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {wanted.map(({ url, viewport }) => {
          const key = `${viewport} ${url}`
          const src = apiUrl(`/api/audits/${audit.id}/screenshot?viewport=${viewport}&page=${encodeURIComponent(url)}&t=${encodeURIComponent(taken[key] ?? "")}`)
          return (
            <figure key={key} className="overflow-hidden rounded-lg border bg-card">
              {taken[key] ? (
                <ShotImage key={src} src={src} alt={`${viewport} screenshot of ${url}`} />
              ) : (
                <div className="flex h-56 items-center justify-center bg-muted text-sm text-muted-foreground">No screenshot</div>
              )}
              <figcaption className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="truncate" title={url}>
                    {new URL(url).pathname}
                  </span>
                  <ViewportIcon viewport={viewport} />
                </span>
                <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => take(url, viewport)}>
                  {busy === key ? "Taking" : "Take again"}
                </Button>
              </figcaption>
            </figure>
          )
        })}
      </div>
    </div>
  )
}

/** An audit looks at the site a client has now, so another platform is only worth a note, not a warning. */
function CurrentPlatform({ names, scan }: { names: string[] | undefined; scan: ScanProject }) {
  const [busy, setBusy] = useState(false)
  const found = foundPlatform(names)
  const project = scan.project
  if (!found || !project?.platform || !project.services.includes("Website") || found.choice === project.platform) return null
  const note = switchNote(found.name, project.platform)
  const noted = project.scanNotes.some((n) => n.text === note)
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
      Current site: {found.name}. Being built on: {project.platform}.
      {noted ? (
        <span>Noted on the project.</span>
      ) : (
        <Button
          variant="outline"
          size="sm"
          disabled={busy}
          title={`Adds "${note}" with today's date`}
          onClick={async () => {
            setBusy(true)
            await attempt(async () => scan.update({ scanNotes: (await addScanNote(project.id, note)).scanNotes }), "Note added to the project.")
            setBusy(false)
          }}
        >
          Add a note to the project
        </Button>
      )}
    </p>
  )
}

function Technical({ a }: { a: AuditData }) {
  const ids = (o: Record<string, number> | undefined) => Object.keys(o ?? {}).join(", ") || "Not found"
  const rows: [string, string][] = [
    ["Platform", a.platform?.join(", ") || "Not detected"],
    ["Server", a.server || "Not shown"],
    ["Google Tag Manager", ids(a.tracking?.gtm)],
    ["Google Analytics 4", ids(a.tracking?.ga4)],
    ["Universal Analytics (retired)", ids(a.tracking?.ua)],
    ["Google Ads", ids(a.tracking?.ads)],
    ["Meta Pixel", ids(a.tracking?.metaPixel)],
    ["Search Console tag", a.tracking?.gsc ? "Found" : "Not found"],
    ["robots.txt", a.siteChecks?.robots ? "Found" : "Missing"],
    ["Sitemap", a.siteChecks?.sitemap ? "Found" : "Missing"],
    ["llms.txt", a.siteChecks?.llms ? "Found" : "Missing"],
    ["Schema types", ids(a.schemaAgg)],
    ["Images without alt text", `${a.assets?.missingAlt ?? 0} of ${a.assets?.images ?? 0}`],
  ]
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
      <Section title="Technology and tracking">
        <dl className="divide-y text-sm">
          {rows.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[8rem_minmax(0,1fr)] sm:grid-cols-[14rem_minmax(0,1fr)] gap-4 py-2">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="wrap-anywhere">{v}</dd>
            </div>
          ))}
        </dl>
      </Section>
      {!!a.og?.length && (
        <Section title="Social sharing tags, home page">
          <ul className="divide-y text-sm">
            {a.og.map((r) => (
              <li key={r.tag} className="grid grid-cols-[6rem_4rem_minmax(0,1fr)] sm:grid-cols-[9rem_5rem_minmax(0,1fr)] gap-3 py-2">
                <span>{r.tag}</span>
                <span>
                  <Badge variant={r.status === "pass" ? "outline" : r.status === "warn" ? "secondary" : "destructive"}>{r.status}</Badge>
                </span>
                <span className="wrap-anywhere">
                  {r.value || "Missing"} <span className="text-muted-foreground">{r.note ?? r.rule}</span>
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {a.robotsText && (
        <Section title="robots.txt">
          <pre className="max-h-80 overflow-auto rounded-md bg-muted p-3 text-xs">{a.robotsText}</pre>
        </Section>
      )}
      <p className="text-sm text-muted-foreground">
        Want the checks changed? Edit the <Link href="/settings" className="underline underline-offset-4">checklist</Link>.
      </p>
    </div>
  )
}
