import { PAGES_NOTE, pageNames, pageRows, pathOf, plainFinding, plainWords } from "@overseer/checks/plain"
import { type PdfSection, pdfDocument } from "@overseer/reports/pdf"
import { countLevels, levelOf } from "@/lib/levels"
import type { Report, ReportIssue } from "@/lib/types"

/** Lines shown for one problem. The full list stays in Seekr. */
const MOST_LINES = 15

const quoted = (text: string) => /"([^"]+)"/.exec(text)?.[1]
const address = (text: string) => /https?:\/\/\S+/.exec(text)?.[0].replace(/[.,]$/, "")
const short = (text: string, most = 140) => (text.length > most ? `${text.slice(0, most - 3)}...` : text)

/** What exactly to look for: the word, link, picture or color. Empty when the page says enough. */
function detailOf(i: ReportIssue): string {
  const m = i.message
  switch (i.rule) {
    case "broken-link": {
      const name = /Link text: "(.*)"\.$/.exec(m)?.[1]
      const url = m.split(" is broken")[0]
      return name && name !== "(none)" ? `"${name}" goes to ${url}` : url
    }
    case "broken-anchor":
    case "invalid-href":
    case "link-no-href":
    case "link-empty-href":
    case "dead-button":
      return m.includes("(no text)") || !quoted(m) ? "One without text" : `"${quoted(m)}"`
    case "broken-image":
    case "broken-asset":
    case "mixed-content":
      return address(m) ?? ""
    case "js-error":
    case "console-error":
      return short(m)
    case "typo":
    case "typo-case":
      return m
    case "psi-slow":
      return ["mobile", "desktop"].flatMap((s) => { const n = new RegExp(`${s} performance (\\d+)`).exec(m)?.[1]; return n ? [`${s === "mobile" ? "Phones" : "Computers"}: ${n} out of 100`] : [] }).join(", ")
    case "style-rare-font":
      return quoted(m) ?? ""
    case "style-many-fonts":
      return m.split(": ")[1]?.replace(/\.$/, "") ?? ""
    case "style-many-text-colors":
      return `${parseInt(m)} colors`
    case "style-many-font-sizes":
      return `${parseInt(m)} sizes`
  }
  if (i.rule.startsWith("style-near-duplicate")) return (m.match(/#[0-9a-f]{3,8}\b/gi) ?? []).slice(0, 2).join(" and ")
  if (i.rule.startsWith("vision-")) return plainWords(m.replace(/ \(https?:\/\/[^)]*\)$/, ""))
  return ""
}

/** One row per problem, with every place it was found in the last column. */
function problemRows(issues: ReportIssue[], pageCount: number): string[][] {
  const groups = new Map<string, { fix: string; places: string[] }>()
  for (const i of issues) {
    const [problem, fix] = i.rule.startsWith("vision-") ? [i.title.replace("Visual check: ", ""), "Look at the page yourself. An AI noticed this, and it can be wrong."] : plainFinding(i)
    const group = groups.get(problem) ?? { fix, places: [] }
    groups.set(problem, group)
    const detail = detailOf(i)
    const pages = pageNames(i.pages)
    const all = i.pages.length > 1 && i.pages.length >= pageCount
    if (detail) group.places.push(pages.length ? `${detail} (on ${all ? "all pages" : pages.join(", ")})` : detail)
    else group.places.push(...(all ? [`All ${pageCount} pages`] : i.pages.length ? i.pages.map((p) => (pathOf(p) === "/" ? "Home page" : pathOf(p))) : ["Whole site"]))
  }
  return [...groups].map(([problem, { fix, places }]) => {
    const all = [...new Set(places)]
    return [problem, fix, [...all.slice(0, MOST_LINES), ...(all.length > MOST_LINES ? [`and ${all.length - MOST_LINES} more, listed in Seekr`] : [])].join("\n")]
  })
}

/** Seekr's report as printable HTML in plain words, for the shared PDF export. */
export function seekrReportHtml(report: Report): string {
  const counts = report.counts ?? countLevels(report.issues)
  const head = ["Problem", "How to fix it", "Where"]
  const fix = problemRows(report.issues.filter((i) => levelOf(i) === "issue"), report.pages.length)
  const improve = problemRows(report.issues.filter((i) => levelOf(i) === "warning"), report.pages.length)
  const sections: PdfSection[] = [fix.length ? { heading: "Fix these first", head, rows: fix } : { heading: "Fix these first", text: "Nothing to fix. Nice." }]
  if (improve.length) sections.push({ heading: "Worth improving", head, rows: improve })

  const site = report.site
  if (site) {
    const found = (yes: unknown) => (yes ? "Yes" : "No")
    const fine = (site.vision ?? []).filter((v) => v.pass).map((v) => v.label)
    const unsure = (site.vision ?? []).filter((v) => v.pass === null).map((v) => v.label)
    sections.push({
      heading: "About this site",
      head: ["What we looked for", "Result"],
      rows: [
        ...(site.psi ?? []).map((p) => [
          `Google's scores on ${p.strategy === "mobile" ? "phones" : "computers"}, out of 100`,
          `Speed ${p.scores.performance ?? "not tested"}, access for people with disabilities ${p.scores.accessibility ?? "not tested"}, search ${p.scores.seo ?? "not tested"}`,
        ]),
        ["Google Analytics, which counts visitors", found(Object.keys(site.tracking.ga4).length)],
        ["Google Tag Manager, which holds tracking codes", found(Object.keys(site.tracking.gtm).length)],
        ["Google Search Console, which shows how the site does in search", site.tracking.gsc ? "Yes" : "Not seen on the page"],
        ["Rules for search engines (robots.txt)", found(site.robotsTxt)],
        ["List of all pages for search engines (sitemap)", found(site.sitemap)],
        ["Guide for AI tools (llms.txt)", found(site.llms)],
        ["AI tools that may not read the site", site.aiBlocked.join(", ") || "None"],
        ["Built with", site.platforms.join(", ") || "Not known"],
        ...(fine.length ? [["Looks fine to the AI", fine.join(", ")]] : []),
        ...(unsure.length ? [["The AI was not sure, so please check", unsure.join(", ")]] : []),
      ],
    })
  }
  sections.push({ heading: "Pages we checked", text: PAGES_NOTE, head: ["Page", "Address", "Result"], rows: pageRows(report.pages) })
  return pdfDocument({
    title: "Website check",
    subtitle: `${report.options.url} · ${new Date(report.finishedAt).toLocaleDateString("en-US", { dateStyle: "long" })}`,
    stats: [
      { label: "To fix (goal: 0)", value: counts.issues },
      { label: "Worth improving", value: counts.warnings },
      { label: "Pages checked", value: report.pages.length },
      { label: "Links that do not work", value: `${report.links.filter((l) => !l.ok).length} of ${report.links.length}` },
    ],
    sections,
    footer: "Made with Seekr, part of Overseer.",
  })
}
