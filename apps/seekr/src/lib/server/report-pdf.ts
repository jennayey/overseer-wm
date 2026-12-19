import { type PdfSection, pdfDocument } from "@overseer/reports/pdf"
import { countLevels, levelOf } from "@/lib/levels"
import { modeLabel } from "@/lib/saved-scans"
import type { Report } from "@/lib/types"

/** Seekr's report as printable HTML for the shared PDF export. */
export function seekrReportHtml(report: Report): string {
  const counts = report.counts ?? countLevels(report.issues)
  const broken = report.links.filter((l) => !l.ok).length
  const byLevel = [...report.issues].sort((a, b) => Number(levelOf(a) === "warning") - Number(levelOf(b) === "warning"))
  const sections: PdfSection[] = [
    {
      heading: "Findings",
      text: byLevel.length ? undefined : "Nothing found. Nice.",
      head: ["Level", "Finding", "Details", "Pages"],
      rows: byLevel.slice(0, 400).map((i) => [
        levelOf(i) === "issue" ? "Issue" : "Warning",
        i.title,
        [i.message, i.fix ? `Fix: ${i.fix}` : ""].filter(Boolean).join("\n"),
        i.pages.length ? i.pages.slice(0, 5).join("\n") + (i.pages.length > 5 ? `\n+${i.pages.length - 5} more` : "") : "Whole site",
      ]),
    },
  ]
  const site = report.site
  if (site) {
    sections.push({
      heading: "Site checks",
      head: ["Check", "Result"],
      rows: [
        ["robots.txt", site.robotsTxt ? "Found" : "Missing"],
        ["sitemap.xml", site.sitemap ? "Found" : "Missing"],
        ["llms.txt", site.llms ? "Found" : "Missing"],
        ["AI crawlers blocked", site.aiBlocked.join(", ") || "None"],
        ["GA4", Object.keys(site.tracking.ga4).join(", ") || "Not found"],
        ["Tag Manager", Object.keys(site.tracking.gtm).join(", ") || "Not found"],
        ["Search Console tag", site.tracking.gsc ? "Found" : "Not found"],
        ["Platform", site.platforms.join(", ") || "Not detected"],
        ...(site.psi ?? []).map((p) => [
          `PageSpeed (${p.strategy})`,
          `Performance ${p.scores.performance ?? "n/a"}, Accessibility ${p.scores.accessibility ?? "n/a"}, SEO ${p.scores.seo ?? "n/a"}`,
        ]),
        ...(site.vision ?? []).map((v) => [`Visual: ${v.label}`, v.pass === false ? `Needs a look. ${v.detail}` : v.pass ? "Looks fine" : "Unsure"]),
      ],
    })
  }
  sections.push({
    heading: "Pages scanned",
    head: ["Page", "Status"],
    rows: report.pages.map((p) => [p.url, p.error ? `Failed: ${p.error}` : String(p.status ?? "n/a")]),
  })
  return pdfDocument({
    title: "Seekr QA report",
    subtitle: `${report.options.url} · ${modeLabel(report.options.mode)} · ${new Date(report.finishedAt).toUTCString()}`,
    stats: [
      { label: "Issues (goal: 0)", value: counts.issues },
      { label: "Warnings", value: counts.warnings },
      { label: "Pages scanned", value: report.pages.length },
      { label: "Broken links", value: `${broken} / ${report.links.length}` },
    ],
    sections,
    footer: "Made with Seekr, part of Overseer.",
  })
}
