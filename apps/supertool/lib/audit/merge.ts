import type { PsiResult } from "@overseer/checks/psi"
import { addTrackers, emptyTracking, trackingFindings } from "@overseer/checks/tracking"
import type { CheckResult } from "@overseer/supertool-kit/proposals/types.ts"
import { socialCheck } from "./business.ts"
import type { ChecklistItem } from "@overseer/supertool-kit/checklist.ts"
import { hiddenByModules } from "./custom.ts"
import type { AuditData, ChecklistData, GroupedFinding, PageFinding, PageScan, PageSpeedData, PsiSide, SiteFiles } from "./types.ts"

/** Puts the page scans together into one audit. */

const RANK = { critical: 0, warning: 1, info: 2 }

export function groupFindings(pages: { url: string; findings: PageFinding[] }[]): GroupedFinding[] {
  const groups = new Map<string, GroupedFinding>()
  for (const page of pages) {
    for (const f of page.findings) {
      const g = groups.get(f.rule)
      if (!g) groups.set(f.rule, { rule: f.rule, title: f.title, category: f.category, severity: f.severity, message: f.message, fix: f.fix, count: 1, pages: [page.url] })
      else {
        g.count++
        if (!g.pages.includes(page.url)) g.pages.push(page.url)
      }
    }
  }
  return [...groups.values()].sort((a, b) => RANK[a.severity] - RANK[b.severity] || b.pages.length - a.pages.length || b.count - a.count)
}

/** PageSpeed in the shape the original stored, so proposals read old and new audits the same way. */
export function psiSide(r: PsiResult | null | undefined): PsiSide | null {
  if (!r) return null
  return {
    scores: r.scores,
    metrics: {
      firstContentfulPaint: r.metrics["First Contentful Paint"] ?? null,
      largestContentfulPaint: r.metrics["Largest Contentful Paint"] ?? null,
      totalBlockingTime: r.metrics["Total Blocking Time"] ?? null,
      cumulativeLayoutShift: r.metrics["Cumulative Layout Shift"] ?? null,
      speedIndex: r.metrics["Speed Index"] ?? null,
      ...r.details,
    },
  }
}

export function buildAudit(input: { url: string; pages: PageScan[]; site: SiteFiles | null; notes: string[]; off?: string[] }): AuditData {
  const read = input.pages.filter((p) => !p.error)
  const home = input.pages[0]
  const tracking = emptyTracking()
  const schemaAgg: Record<string, number> = {}
  for (const p of read) {
    if (p.trackers) addTrackers(tracking, p.trackers)
    for (const t of p.seo?.jsonLdTypes ?? []) schemaAgg[t] = (schemaAgg[t] ?? 0) + 1
  }
  const findings = groupFindings([...read, { url: input.url, findings: trackingFindings(tracking) }]).filter((f) => !hiddenByModules(f.rule, input.off ?? []))
  return {
    url: input.url,
    host: new URL(input.url).hostname,
    platform: home?.platform?.platforms ?? [],
    server: home?.platform?.server ?? null,
    pageCount: input.pages.length,
    tracking,
    siteChecks: { robots: !!input.site?.robots, sitemap: !!input.site?.sitemap, llms: !!input.site?.llms },
    robotsText: input.site?.robotsText.slice(0, 20_000) ?? "",
    schemaAgg,
    results: input.pages.map((p) => ({ url: p.url, title: p.title || null, status: p.status, seo: p.seo, ...(p.error ? { error: p.error } : {}) })),
    seoSummary: {
      pages: input.pages.length,
      missingTitle: read.filter((p) => !p.seo?.title).length,
      missingDescription: read.filter((p) => !p.seo?.description).length,
      errors: input.pages.filter((p) => p.error || (p.status ?? 0) >= 400).length,
    },
    assets: { images: read.reduce((n, p) => n + p.images, 0), missingAlt: read.reduce((n, p) => n + p.missingAlt, 0) },
    findings,
    og: input.off?.includes("sharing") ? undefined : home?.og,
    notes: input.notes,
  }
}

/**
 * The business checks for the whole site. The home page decides, except that booking, a contact form,
 * a privacy policy or schema on any scanned page counts, and social links are read from every page.
 */
export function buildChecklist(input: {
  pages: PageScan[]
  speed: PageSpeedData | null
  items: ChecklistItem[]
  desktop: Record<string, CheckResult> | null
  mobile: Record<string, CheckResult> | null
}): ChecklistData {
  const read = input.pages.filter((p) => !p.error)
  const checks: Record<string, CheckResult> = { ...read[0]?.checks }
  for (const id of ["onlineBooking", "contactForm", "privacyPolicy", "schemaMarkup"]) {
    if (!checks[id] || checks[id].pass) continue
    const other = read.find((p) => p.checks[id]?.pass)
    if (other) checks[id] = other.checks[id]
  }
  checks.socialLinks = socialCheck(read.flatMap((p) => (p.social ? [p.social] : [])))

  const enabled = input.items.filter((i) => i.type === "code" && i.enabled)
  const codeChecks: Record<string, CheckResult> = {}
  for (const item of enabled) if (checks[item.id]) codeChecks[item.id] = { ...checks[item.id], label: item.label }

  const perf = input.speed?.mobile?.scores.performance
  if (typeof perf === "number")
    codeChecks.pageSpeed = { label: "Page Speed", pass: perf >= 50, detail: `Mobile performance score: ${perf}/100${perf < 50 ? ". Below 50 hurts ad quality score and user experience." : ""}` }
  return { codeChecks, geminiDesktop: input.desktop, geminiMobile: input.mobile }
}

/** One answer from the team photo checks of up to two pages. */
export function teamPhotoVerdict(answers: { url: string; pass: boolean | null; detail: string }[], dedicatedPage: boolean): CheckResult | null {
  if (!answers.length) return null
  const label = "Team Photos"
  const yes = answers.find((a) => a.pass === true)
  if (yes) return { label, pass: true, detail: yes.detail }
  const details = answers.map((a) => a.detail).filter(Boolean).join(" ")
  // Only a fail when a team or about page was checked and every answer was a clear no.
  if (dedicatedPage && answers.every((a) => a.pass === false)) return { label, pass: false, detail: details }
  return { label, pass: null, detail: `Could not confirm the team photos.${dedicatedPage ? "" : " Only the home page was checked."} ${details}`.trim() }
}
