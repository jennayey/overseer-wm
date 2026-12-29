import { type PdfSection, pdfDocument } from "@overseer/reports/pdf"
import type { Audit } from "../server/store.ts"
import { checkGroups, resultWord } from "./groups.ts"
import { SCORE_CATEGORIES, tierOf } from "./scoring.ts"

/** The audit as printable HTML for the shared PDF export. */
export function auditReportHtml(audit: Audit): string {
  const a = audit.audit!
  const sections: PdfSection[] = []
  if (audit.scores) sections.push({ heading: "Score", head: ["Category", "Points"], rows: SCORE_CATEGORIES.map((c) => [c.label, `${audit.scores![c.key] ?? 0} / ${c.max}`]) })
  for (const g of checkGroups(audit)) sections.push({ heading: g.title, head: ["Check", "Result", "Details"], rows: g.checks.map(([, c]) => [c.label ?? "", resultWord(c.pass), c.detail ?? ""]) })
  if (a.findings?.length)
    sections.push({
      heading: "Findings",
      head: ["Level", "Finding", "Details", "Pages"],
      rows: a.findings.slice(0, 200).map((f) => [f.severity, f.title, [f.message, f.fix ? `Fix: ${f.fix}` : ""].filter(Boolean).join("\n"), f.pages.slice(0, 5).join("\n") + (f.pages.length > 5 ? `\n+${f.pages.length - 5} more` : "")]),
    })
  sections.push({
    heading: "Pages scanned",
    head: ["Page", "Status", "Title"],
    rows: a.results.map((p) => [p.url, p.error ? "Failed" : String(p.status ?? "n/a"), p.title ?? ""]),
  })
  const total = audit.total ?? 0
  return pdfDocument({
    title: "Website audit",
    subtitle: `${audit.url} · ${audit.finishedAt ? new Date(audit.finishedAt).toLocaleDateString("en-US", { dateStyle: "long" }) : ""}`,
    stats: [
      { label: `Score: ${tierOf(total).label}`, value: `${total} / 20` },
      { label: "PageSpeed mobile", value: audit.speed?.mobile?.scores.performance ?? "n/a" },
      { label: "PageSpeed desktop", value: audit.speed?.desktop?.scores.performance ?? "n/a" },
      { label: "Pages", value: a.pageCount },
    ],
    sections,
    footer: "Made with Supertool, part of Overseer.",
  })
}
