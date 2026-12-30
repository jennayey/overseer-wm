import type { Audit } from "../server/store.ts"
import { checkGroups, resultWord } from "./groups.ts"
import type { AuditData } from "./types.ts"

/** The text files of a project download. Names and columns follow the original Supertool. */

export interface PageText {
  title: string
  description: string
  headings: { level: number; text: string }[]
  body: string
}

/** File name of a page, like "example.com__about_team". Two addresses never share a name. */
export function pageNames(urls: string[]): Map<string, string> {
  const names = new Map<string, string>()
  const used = new Set<string>()
  for (const url of urls) {
    if (names.has(url)) continue
    const u = new URL(url)
    const base = `${u.hostname}__${u.pathname.replace(/^\/+|\/+$/g, "").replace(/\//g, "_") || "home"}`.replace(/[^a-z0-9_.-]/gi, "-").slice(0, 150)
    let name = base
    for (let i = 2; used.has(name.toLowerCase()); i++) name = `${base}-${i}`
    used.add(name.toLowerCase())
    names.set(url, name)
  }
  return names
}

/** Name of every download of a report, without its ending: "Site title (example.com) 2026-12-30 10-17", with the time the download was made where the person is. */
export function projectName(audit: Pick<Audit, "url" | "audit">, now = new Date()): string {
  const bare = (url: string) => url.replace(/\/+$/, "")
  const results = audit.audit?.results ?? []
  const title = (results.find((r) => bare(r.url) === bare(audit.url)) ?? results[0])?.title ?? ""
  // Characters that Windows or Mac file names can't hold.
  const safe = (s: string) => s.replace(/[\\/:*?"<>|\p{Cc}]+/gu, "-").replace(/\s+/g, " ").trim()
  const short = [...safe(title)].slice(0, 80).join("").replace(/^[.\s-]+|[.\s-]+$/g, "")
  const site = safe(new URL(audit.url).host.replace(/^www\./, ""))
  const two = (n: number) => String(n).padStart(2, "0")
  const when = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())} ${two(now.getHours())}-${two(now.getMinutes())}`
  return `${short ? `${short} (${site})` : site} ${when}`
}

export const contentText = (url: string, p: PageText) =>
  `URL: ${url}\nTitle: ${p.title}\nDescription: ${p.description}\n\n== Heading outline ==\n${p.headings.map((h) => `${"  ".repeat(h.level - 1)}${"#".repeat(h.level)} ${h.text}`).join("\n")}\n\n== Body text ==\n${p.body}\n`

const place = (url: string) => {
  const path = new URL(url).pathname.replace(/\/+$/, "") || "/"
  return { path, depth: path === "/" ? 0 : path.split("/").length - 1 }
}

export function siteStructure(a: AuditData): string {
  const rows = a.results.map((r) => ({ ...place(r.url), title: r.title })).sort((x, y) => x.path.localeCompare(y.path))
  return `${a.host}\n${rows.map((r) => `${"  ".repeat(r.depth)}${r.path}${r.title ? `   (${r.title})` : ""}\n`).join("")}`
}

export const urlRows = (a: AuditData): unknown[][] => [
  ["URL", "Title", "Path", "Depth", "Status"],
  ...a.results.map((r) => [r.url, r.title, place(r.url).path, place(r.url).depth, r.error ? "Failed" : r.status]),
]

export const seoRows = (a: AuditData): unknown[][] => [
  ["URL", "Title", "Title Length", "Meta Description", "Desc Length", "Canonical", "Robots", "H1 Count", "OG Title", "OG Image", "JSON-LD Types", "Lang"],
  ...a.results.map(({ url, seo: s = {} }) => [url, s.title, s.title?.length ?? 0, s.description, s.description?.length ?? 0, s.canonical, s.robots, s.h1Count, s.ogTitle ? "yes" : "no", s.ogImage ? "yes" : "no", s.jsonLdTypes?.join(" "), s.lang]),
]

/** The CSV report: every check and finding. */
export const reportRows = (audit: Audit): unknown[][] => [
  ["Type", "Result", "Name", "Details", "Pages"],
  ...checkGroups(audit).flatMap((g) => g.checks.map(([, c]) => [g.title, resultWord(c.pass), c.label, c.detail, ""])),
  ...(audit.audit?.findings ?? []).map((f) => ["Finding", f.severity, f.title, [f.message, f.fix].filter(Boolean).join(" Fix: "), f.pages.join("\n")]),
]

export const auditJson = (audit: Audit) => ({ url: audit.url, scannedAt: audit.finishedAt, scores: audit.scores, audit: audit.audit, checklist: audit.checklist, pagespeed: audit.speed })
