import { psiFindings } from "@overseer/checks/psi"
import { seoSiteChecks } from "@overseer/checks/seo"
import { addTrackers, emptyTracking, trackingFindings } from "@overseer/checks/tracking"
import { visionFindings } from "@overseer/checks/vision"
import { isRuleEnabled } from "@overseer/seekr-kit/checklist.ts"
import { countLevels } from "@/lib/levels"
import type {
  SiteChecks,
  Finding,
  LinkStatus,
  PageResult,
  Report,
  ReportIssue,
  ScanOptions,
  StyleStats,
  ValueSample,
} from "@/lib/types"
import { aiCrawlerReport } from "@overseer/checks/seo"
import { pageKey } from "@/lib/url"

const aiBlocked = (robots: string) => aiCrawlerReport(robots).blocked.map((b) => b.replace(/ \(.*\)$/, ""))

type NewFinding = Omit<Finding, "page"> & { pages: string[] }

/** What the browser collected about the whole site (sitemap, PageSpeed, Gemini). */
export interface SiteInput {
  robotsTxt: string | null
  sitemapFound: boolean
  llmsFound: boolean
  psi?: SiteChecks["psi"]
  psiError?: string
  vision?: SiteChecks["vision"]
  visionError?: string
}

/** Builds the final report from every scanned page and every checked link. */
export function buildReport(
  options: ScanOptions,
  pages: PageResult[],
  links: LinkStatus[],
  startedAt: string,
  siteInput?: SiteInput,
): Report {
  const extra: NewFinding[] = []
  extra.push(...brokenLinkFindings(pages, links))
  extra.push(...crossPageAnchorFindings(pages))
  const styles = mergeStyles(pages.map((p) => p.styles))
  extra.push(...styleFindings(styles))

  const site = siteInput ? summarizeSite(pages, siteInput) : undefined
  if (siteInput && site) {
    const root = pages[0]?.finalUrl || options.url
    const schema = Array.from(new Set(pages.flatMap((p) => p.seo?.jsonLdTypes ?? [])))
    const siteWide = [
      ...seoSiteChecks({ robotsTxt: siteInput.robotsTxt, sitemapFound: siteInput.sitemapFound, llmsFound: siteInput.llmsFound }, schema),
      ...trackingFindings(site.tracking),
    ]
    extra.push(...siteWide.map((f) => ({ ...f, pages: [] as string[] })))
    extra.push(...psiFindings(site.psi ?? [], root).map((f) => ({ ...f, pages: [root] })))
    extra.push(...visionFindings(site.vision ?? [], root).map((f) => ({ ...f, pages: [root] })))
  }

  // The team checklist can turn off whole groups of checks.
  const enabled = (f: { rule: string }) => isRuleEnabled(f.rule, options.disabledChecks)
  const issues = mergeIssues(pages.flatMap((p) => p.findings).filter(enabled), extra.filter(enabled))
  return {
    id: `${Date.now()}`,
    startedAt,
    finishedAt: new Date().toISOString(),
    options,
    pages,
    issues,
    links,
    styles,
    counts: countLevels(issues),
    site,
  }
}

function summarizeSite(pages: PageResult[], input: SiteInput): SiteChecks {
  const tracking = emptyTracking()
  const platforms = new Set<string>()
  let server: string | null = null
  for (const p of pages) {
    if (!p.seo) continue
    addTrackers(tracking, p.seo.trackers)
    for (const name of p.seo.platform.platforms) platforms.add(name)
    server ??= p.seo.platform.server
  }
  const ai = input.robotsTxt ? aiBlocked(input.robotsTxt) : []
  return {
    robotsTxt: input.robotsTxt !== null,
    sitemap: input.sitemapFound,
    llms: input.llmsFound,
    aiBlocked: ai,
    psi: input.psi,
    psiError: input.psiError,
    vision: input.vision,
    visionError: input.visionError,
    tracking,
    platforms: Array.from(platforms),
    server,
  }
}

function brokenLinkFindings(pages: PageResult[], links: LinkStatus[]): NewFinding[] {
  const out: NewFinding[] = []
  for (const link of links) {
    if (link.ok) continue
    const refs = pages.flatMap((p) =>
      p.links.filter((l) => l.url === link.url).map((l) => ({ page: p.url, ...l })),
    )
    if (!refs.length) continue
    const status = link.status ? `HTTP ${link.status}` : link.error || "no response"
    out.push({
      rule: "broken-link",
      title: "Broken link",
      category: "links",
      severity: "critical",
      message: `${link.url} is broken (${status}). Link text: "${refs[0].text || "(none)"}".`,
      selector: refs[0].selector,
      fix: "Update the link to a working URL or remove it.",
      pages: unique(refs.map((r) => r.page)),
    })
  }
  return out
}

function crossPageAnchorFindings(pages: PageResult[]): NewFinding[] {
  const byKey = new Map(pages.map((p) => [pageKey(p.finalUrl || p.url), p]))
  for (const p of pages) byKey.set(pageKey(p.url), p)
  const out = new Map<string, NewFinding>()
  for (const p of pages) {
    for (const f of p.fragmentLinks) {
      let target: string
      let key: string
      try {
        const u = new URL(f.url)
        target = decodeURIComponent(u.hash.slice(1))
        key = pageKey(f.url)
      } catch {
        continue
      }
      const dest = byKey.get(key)
      if (!dest || dest.error || !target || target === "top") continue
      if (dest.anchorIds.includes(target)) continue
      const id = `${f.url}`
      const existing = out.get(id)
      if (existing) {
        existing.pages = unique([...existing.pages, p.url])
        continue
      }
      out.set(id, {
        rule: "broken-anchor",
        title: "Anchor link target is missing",
        category: "links",
        severity: "warning",
        message: `Link "${f.text || f.url}" goes to ${f.url}, but that page has no element with id "${target}".`,
        selector: f.selector,
        fix: `Add id="${target}" on the target page, or fix the link.`,
        pages: [p.url],
      })
    }
  }
  return Array.from(out.values())
}

export function mergeStyles(list: StyleStats[]): StyleStats {
  const merged: StyleStats = {
    elements: 0,
    colors: {},
    backgrounds: {},
    fonts: {},
    fontSizes: {},
    spacing: {},
  }
  const add = (into: Record<string, ValueSample>, from: Record<string, ValueSample>) => {
    for (const [k, v] of Object.entries(from)) {
      if (into[k]) into[k] = { ...into[k], count: into[k].count + v.count }
      else into[k] = { ...v }
    }
  }
  for (const s of list) {
    merged.elements += s.elements
    add(merged.colors, s.colors)
    add(merged.backgrounds, s.backgrounds)
    add(merged.fonts, s.fonts)
    add(merged.fontSizes, s.fontSizes)
    add(merged.spacing, s.spacing)
  }
  return merged
}

// ---- Color helpers ----

export function parseColor(value: string): [number, number, number, number] | null {
  const m = value.match(/rgba?\(([^)]+)\)/)
  if (!m) return null
  const parts = m[1].split(/[\s,/]+/).filter(Boolean).map(Number)
  if (parts.length < 3 || parts.some((n) => Number.isNaN(n))) return null
  return [parts[0], parts[1], parts[2], parts[3] ?? 1]
}

export function toHex(value: string): string {
  const c = parseColor(value)
  if (!c) return value
  const hex = c
    .slice(0, 3)
    .map((n) => Math.round(n).toString(16).padStart(2, "0"))
    .join("")
  return `#${hex}${c[3] < 1 ? Math.round(c[3] * 255).toString(16).padStart(2, "0") : ""}`
}

function toLab([r, g, b]: [number, number, number, number]) {
  const lin = (v: number) => {
    v /= 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const [R, G, B] = [lin(r), lin(g), lin(b)]
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047
  const y = R * 0.2126 + G * 0.7152 + B * 0.0722
  const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))]
}

function deltaE(a: string, b: string) {
  const ca = parseColor(a)
  const cb = parseColor(b)
  if (!ca || !cb || Math.abs(ca[3] - cb[3]) > 0.05) return Infinity
  const la = toLab(ca)
  const lb = toLab(cb)
  return Math.hypot(la[0] - lb[0], la[1] - lb[1], la[2] - lb[2])
}

const NEAR_DUPLICATE = 6

function nearDuplicateColors(
  map: Record<string, ValueSample>,
  kind: "text" | "background",
): NewFinding[] {
  const entries = Object.entries(map).sort((a, b) => b[1].count - a[1].count)
  const out: NewFinding[] = []
  const flagged = new Set<string>()
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const [common, cs] = entries[i]
      const [rare, rs] = entries[j]
      if (flagged.has(rare)) continue
      const d = deltaE(common, rare)
      if (d > 0 && d < NEAR_DUPLICATE) {
        flagged.add(rare)
        out.push({
          rule: `style-near-duplicate-${kind}-color`,
          title: `Near-duplicate ${kind} colors`,
          category: "style",
          severity: "warning",
          message: `${toHex(rare)} (used ${rs.count}×) is almost the same as ${toHex(common)} (used ${cs.count}×). This is usually a one-off value that should use the main color.`,
          selector: rs.selector,
          fix: `Replace ${toHex(rare)} with ${toHex(common)}, ideally through a shared color variable.`,
          pages: [],
        })
      }
    }
  }
  return out.slice(0, 20)
}

const ICON_FONT = /icon|awesome|material|glyph|symbol/i

function styleFindings(s: StyleStats): NewFinding[] {
  const out: NewFinding[] = []
  out.push(...nearDuplicateColors(s.colors, "text"))
  out.push(...nearDuplicateColors(s.backgrounds, "background"))

  const textColors = Object.keys(s.colors).length
  if (textColors > 12) {
    out.push({
      rule: "style-many-text-colors",
      title: "Too many text colors",
      category: "style",
      severity: "info",
      message: `${textColors} different text colors are used. Most design systems use fewer than 10.`,
      fix: "Consolidate text colors into a small palette.",
      pages: [],
    })
  }

  const fontTotal = Object.values(s.fonts).reduce((a, v) => a + v.count, 0)
  const fonts = Object.entries(s.fonts).filter(([f]) => f && !ICON_FONT.test(f))
  if (fonts.length > 1) {
    for (const [family, v] of fonts) {
      if (v.count / fontTotal < 0.03) {
        out.push({
          rule: "style-rare-font",
          title: "Font family used only a few times",
          category: "style",
          severity: "warning",
          message: `"${family}" is used on only ${v.count} of ${fontTotal} text elements. It may be a leftover or a missing font fallback.`,
          selector: v.selector,
          fix: "Switch these elements to one of the site's main fonts.",
          pages: [],
        })
      }
    }
  }
  if (fonts.length > 3) {
    out.push({
      rule: "style-many-fonts",
      title: "Too many font families",
      category: "style",
      severity: "info",
      message: `${fonts.length} font families are used: ${fonts.map(([f]) => f).join(", ")}.`,
      fix: "Most sites use one or two font families.",
      pages: [],
    })
  }

  const sizes = Object.entries(s.fontSizes)
  if (sizes.length > 10) {
    const rare = sizes
      .filter(([, v]) => v.count <= 2)
      .sort((a, b) => parseFloat(a[0]) - parseFloat(b[0]))
    out.push({
      rule: "style-many-font-sizes",
      title: "Too many font sizes",
      category: "style",
      severity: "info",
      message: `${sizes.length} different font sizes are used.${rare.length ? ` Rarely used: ${rare.map(([k]) => k).join(", ")}.` : ""}`,
      selector: rare[0]?.[1].selector,
      fix: "Pick a type scale (for example 12, 14, 16, 20, 24, 32px) and stick to it.",
      pages: [],
    })
  }

  const offScale = Object.entries(s.spacing)
    .filter(([k]) => parseInt(k) % 4 !== 0)
    .sort((a, b) => b[1].count - a[1].count)
  if (offScale.length) {
    out.push({
      rule: "style-off-scale-spacing",
      title: "Spacing values off the 4px grid",
      category: "style",
      severity: "info",
      message: `${offScale.length} spacing values are not multiples of 4px: ${offScale
        .slice(0, 12)
        .map(([k, v]) => `${k} (${v.count}×)`)
        .join(", ")}.`,
      selector: offScale[0][1].selector,
      fix: "Round margins and paddings to a consistent spacing scale.",
      pages: [],
    })
  }
  return out
}

// ---- Merging and scoring ----

function mergeIssues(findings: Finding[], extra: NewFinding[]): ReportIssue[] {
  const map = new Map<string, ReportIssue>()
  const put = (f: Omit<Finding, "page">, pages: string[]) => {
    // Same rule on the same element with the same message is one issue, wherever it appears.
    const key = `${f.rule}|${f.selector ?? ""}|${f.message}`
    const existing = map.get(key)
    if (existing) {
      existing.pages = unique([...existing.pages, ...pages])
      return
    }
    map.set(key, { ...f, id: hash(key), pages: unique(pages) })
  }
  for (const f of findings) {
    const { page, ...rest } = f
    put(rest, [page])
  }
  for (const f of extra) {
    const { pages, ...rest } = f
    put(rest, pages)
  }
  const order = { critical: 0, warning: 1, info: 2 }
  return Array.from(map.values()).sort(
    (a, b) => order[a.severity] - order[b.severity] || a.rule.localeCompare(b.rule),
  )
}

function unique<T>(list: T[]) {
  return Array.from(new Set(list))
}

function hash(s: string) {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0
  return (h >>> 0).toString(36)
}
