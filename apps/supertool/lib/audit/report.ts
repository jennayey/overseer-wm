import { PAGES_NOTE, pageRows, plainFinding } from "@overseer/checks/plain"
import { type PdfSection, pdfDocument } from "@overseer/reports/pdf"
import type { Audit } from "../server/store.ts"
import { PLAIN_AREAS, PLAIN_LEVEL, PLAIN_TIER, plainChecks, plainWhere } from "./plain.ts"
import { SCORE_CATEGORIES, tierOf } from "./scoring.ts"

/** The audit as a short report in plain words, for the shared PDF export. */
export function auditReportHtml(audit: Audit): string {
  const a = audit.audit!
  const checks = plainChecks(audit.checklist)
  const findings = a.findings ?? []
  const main = findings.filter((f) => f.severity !== "info")
  const small = [...new Set(findings.filter((f) => f.severity === "info").map((f) => plainFinding(f)[0]))]
  const sections: PdfSection[] = []

  if (checks.fix.length) sections.push({ heading: "What to improve", head: ["What", "What we found", "Why it matters"], rows: checks.fix })
  if (checks.good.length) sections.push({ heading: "What already works well", text: `${checks.good.join(", ")}.` })
  if (checks.unsure.length) sections.push({ heading: "What to check yourself", text: "We could not tell from the scan.", head: ["What", "What we saw"], rows: checks.unsure })
  if (main.length)
    sections.push({
      heading: "Problems on specific pages",
      head: ["Priority", "Problem", "How to fix it", "Where"],
      rows: main.slice(0, 200).map((f) => [PLAIN_LEVEL[f.severity], ...plainFinding(f), plainWhere(f, a)]),
    })
  if (small.length) sections.push({ heading: "Small things to improve later", text: `${small.join(". ")}.` })
  if (audit.scores)
    sections.push({
      heading: "How the score adds up",
      head: ["Area", "Points", "What we look at"],
      rows: SCORE_CATEGORIES.map((c) => [PLAIN_AREAS[c.key][0], `${audit.scores![c.key] ?? 0} of ${c.max}`, PLAIN_AREAS[c.key][1]]),
    })
  sections.push({
    heading: "Pages we checked",
    text: PAGES_NOTE,
    head: ["Page", "Address", "Result"],
    rows: pageRows(a.results),
  })

  const total = audit.total ?? 0
  const speed = (n: number | null | undefined) => (typeof n === "number" ? `${n} / 100` : "Not tested")
  return pdfDocument({
    title: "Website report",
    subtitle: `${audit.url} · ${audit.finishedAt ? new Date(audit.finishedAt).toLocaleDateString("en-US", { dateStyle: "long" }) : ""}`,
    stats: [
      { label: PLAIN_TIER[tierOf(total).tier], value: `${total} / 20` },
      { label: "Speed on phones", value: speed(audit.speed?.mobile?.scores.performance) },
      { label: "Speed on computers", value: speed(audit.speed?.desktop?.scores.performance) },
      { label: "Pages checked", value: a.pageCount },
    ],
    sections,
    footer: "Speed scores come from Google. 90 or more is fast, and below 50 is slow. Made with Supertool, part of Overseer.",
  })
}
