"use client"

import { useMemo, useState } from "react"
import type { OgRow } from "@overseer/checks/og"
import type { PsiResult } from "@overseer/checks/psi"
import type { TrackingSummary } from "@overseer/checks/tracking"
import { Badge } from "@overseer/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@overseer/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@overseer/ui/table"
import type { Report } from "@/lib/types"

/**
 * The report's Site checks tab: PageSpeed, site files, tracking, platform, sharing preview
 * tags and the Gemini visual check. The checks themselves live in @overseer/checks.
 */
export function SiteChecksView({ report }: { report: Report }) {
  const site = report.site
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <PageSpeedCard psi={site?.psi} error={site?.psiError} ran={!!site} />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Site files</CardTitle>
          <CardDescription>What search engines and AI crawlers read first.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm">
          {site ? (
            <>
              <YesNo label="robots.txt" ok={site.robotsTxt} />
              <YesNo label="sitemap.xml" ok={site.sitemap} />
              <YesNo label="llms.txt" ok={site.llms} soft />
              <div className="flex items-start justify-between gap-3">
                <span>AI crawlers blocked</span>
                <span className="text-right text-muted-foreground">
                  {site.aiBlocked.length ? site.aiBlocked.join(", ") : "None"}
                </span>
              </div>
            </>
          ) : (
            <NotRun />
          )}
        </CardContent>
      </Card>
      <TrackingCard tracking={site?.tracking} />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Platform</CardTitle>
          <CardDescription>Detected from the page code and server headers.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm">
          {site ? (
            <>
              <Row label="Built with" value={site.platforms.length ? site.platforms.join(", ") : "Not detected"} />
              <Row label="Server" value={site.server ?? "Not shown"} />
            </>
          ) : (
            <NotRun />
          )}
        </CardContent>
      </Card>
      <VisionCard report={report} />
      <div className="lg:col-span-2">
        <SharingCard report={report} />
      </div>
    </div>
  )
}

function PageSpeedCard({ psi, error, ran }: { psi?: PsiResult[]; error?: string; ran: boolean }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">PageSpeed</CardTitle>
        <CardDescription>Google PageSpeed Insights for the first page. 90 and up is good, under 50 is slow.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 text-sm">
        {psi?.length ? (
          psi.map((r) => (
            <div key={r.strategy} className="grid gap-2">
              <div className="flex items-center justify-between">
                <span className="font-medium capitalize">{r.strategy}</span>
                <div className="flex gap-2">
                  <ScoreBadge label="Performance" value={r.scores.performance} />
                  <ScoreBadge label="Accessibility" value={r.scores.accessibility} />
                  <ScoreBadge label="SEO" value={r.scores.seo} />
                </div>
              </div>
              <div className="grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                {Object.entries(r.metrics).map(([k, v]) => (
                  <span key={k}>
                    {k}: <span className="text-foreground tabular-nums">{v ?? "n/a"}</span>
                  </span>
                ))}
              </div>
            </div>
          ))
        ) : error ? (
          <p className="text-muted-foreground">{error}</p>
        ) : (
          <NotRun ran={ran} />
        )}
      </CardContent>
    </Card>
  )
}

function ScoreBadge({ label, value }: { label: string; value: number | null }) {
  return (
    <Badge variant={value !== null && value < 50 ? "default" : "outline"} className="tabular-nums" title={label}>
      {label.slice(0, 4)} {value ?? "n/a"}
    </Badge>
  )
}

function TrackingCard({ tracking }: { tracking?: TrackingSummary }) {
  const ids = (m: Record<string, number>) => Object.keys(m)
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Tracking</CardTitle>
        <CardDescription>
          Tags found across {tracking?.pages ?? 0} {tracking?.pages === 1 ? "page" : "pages"}. Missing GA4 or Search
          Console counts as an issue.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-2 text-sm">
        {tracking ? (
          <>
            <Row label="Google Analytics 4" value={ids(tracking.ga4).join(", ") || (ids(tracking.gtm).length ? "Maybe, through Tag Manager" : "Not found")} />
            <Row label="Google Tag Manager" value={ids(tracking.gtm).join(", ") || "Not found"} />
            <Row label="Search Console tag" value={tracking.gsc ? `On ${tracking.gsc} ${tracking.gsc === 1 ? "page" : "pages"}` : "Not found (it may be verified by DNS)"} />
            <Row label="Google Ads" value={ids(tracking.ads).join(", ") || "Not found"} />
            <Row label="Meta Pixel" value={ids(tracking.metaPixel).join(", ") || "Not found"} />
            {ids(tracking.ua).length > 0 && <Row label="Old Universal Analytics" value={ids(tracking.ua).join(", ")} />}
          </>
        ) : (
          <NotRun />
        )}
      </CardContent>
    </Card>
  )
}

function VisionCard({ report }: { report: Report }) {
  const site = report.site
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Visual check</CardTitle>
        <CardDescription>Gemini looks at a screenshot of the first page for layout and content problems.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-2 text-sm">
        {site?.vision?.length ? (
          site.vision.map((v) => (
            <div key={v.id} className="grid gap-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{v.label}</span>
                <Badge variant={v.pass === false ? "default" : "outline"}>
                  {v.pass === null ? "Unsure" : v.pass ? "Looks fine" : "Needs a look"}
                </Badge>
              </div>
              {v.detail && <p className="text-muted-foreground">{v.detail}</p>}
            </div>
          ))
        ) : site?.visionError ? (
          <p className="text-muted-foreground">{site.visionError}</p>
        ) : site ? (
          <p className="text-muted-foreground">
            Skipped. Add a Gemini key in{" "}
            <a href="/settings" className="underline">
              Dashboard settings
            </a>{" "}
            to turn it on.
          </p>
        ) : (
          <NotRun />
        )}
      </CardContent>
    </Card>
  )
}

const OG_STATUS: Record<OgRow["status"], string> = { pass: "Pass", warn: "Check", fail: "Fail", missing: "Missing" }

function SharingCard({ report }: { report: Report }) {
  const pages = useMemo(() => report.pages.filter((p) => p.seo?.og?.length), [report])
  const [url, setUrl] = useState(pages[0]?.url ?? "")
  const page = pages.find((p) => p.url === url) ?? pages[0]
  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1.5">
          <CardTitle className="text-base">Sharing preview tags</CardTitle>
          <CardDescription>
            Open Graph and X card values checked against the{" "}
            <a href="https://ogp.me/" target="_blank" rel="noreferrer" className="underline">
              Open Graph
            </a>
            ,{" "}
            <a href="https://developers.facebook.com/docs/sharing/webmasters/images" target="_blank" rel="noreferrer" className="underline">
              Facebook
            </a>{" "}
            and{" "}
            <a href="https://developer.x.com/en/docs/x-for-websites/cards/overview/markup" target="_blank" rel="noreferrer" className="underline">
              X
            </a>{" "}
            standards.
          </CardDescription>
        </div>
        {pages.length > 1 && (
          <select
            value={page?.url}
            onChange={(e) => setUrl(e.target.value)}
            aria-label="Page"
            className="h-8 max-w-72 rounded-md border border-input bg-transparent px-2 text-sm"
          >
            {pages.map((p) => (
              <option key={p.url} value={p.url}>
                {p.url.replace(/^https?:\/\//, "")}
              </option>
            ))}
          </select>
        )}
      </CardHeader>
      <CardContent>
        {!page?.seo ? (
          <NotRun />
        ) : (
          <div className="rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-44">Tag</TableHead>
                  <TableHead>Value</TableHead>
                  <TableHead className="w-24">Result</TableHead>
                  <TableHead className="w-1/3">Standard</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {page.seo.og.map((r) => (
                  <TableRow key={r.tag}>
                    <TableCell className="font-mono text-xs">{r.tag}</TableCell>
                    <TableCell className="max-w-0 whitespace-normal break-words text-xs">
                      {r.value ?? <span className="text-muted-foreground">(none)</span>}
                      {r.note && <span className="block text-muted-foreground">{r.note}</span>}
                    </TableCell>
                    <TableCell>
                      <Badge variant={r.status === "pass" ? "outline" : r.status === "warn" ? "secondary" : "default"}>
                        {OG_STATUS[r.status]}
                      </Badge>
                    </TableCell>
                    <TableCell className="whitespace-normal text-xs text-muted-foreground">{r.rule}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function YesNo({ label, ok, soft }: { label: string; ok: boolean; soft?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span>{label}</span>
      <Badge variant={ok ? "outline" : soft ? "secondary" : "default"}>{ok ? "Found" : "Missing"}</Badge>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span>{label}</span>
      <span className="text-right break-all text-muted-foreground">{value}</span>
    </div>
  )
}

function NotRun({ ran = false }: { ran?: boolean }) {
  return (
    <p className="text-muted-foreground">
      {ran ? "Not run for this scan." : "This scan was saved before site checks existed. Run a new scan to see them."}
    </p>
  )
}
