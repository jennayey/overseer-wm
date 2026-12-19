import type { ReportIssue } from "@/lib/types"

/**
 * Seekr shows an issue count (the goal is 0) and a separate warnings count instead of a score.
 * Team decision 2026-12-19:
 *   issues   = broken links, missing alt text, missing title or meta description,
 *              missing GA4 or Search Console, console errors, spelling
 *   warnings = style consistency, slow PageSpeed, brand color mismatch, Gemini visual notes
 * Anything not named there is an issue when its severity is critical, otherwise a warning.
 */
export type Level = "issue" | "warning"

const ISSUE_RULES = new Set([
  "broken-link",
  "page-http-error",
  "page-load-failed",
  "a11y-image-alt",
  "seo-title-missing",
  "seo-description-missing",
  "tracking-ga4-missing",
  "tracking-gsc-missing",
  "console-error",
  "js-error",
  "typo-case",
])

export function levelOf(issue: Pick<ReportIssue, "rule" | "severity">): Level {
  const r = issue.rule
  if (r.startsWith("style-") || r.startsWith("psi-") || r.startsWith("vision-") || r.startsWith("brand-")) return "warning"
  if (ISSUE_RULES.has(r)) return "issue"
  // Capitalized unknown words are usually names, so only lower case typos count as issues.
  if (r === "typo") return issue.severity === "info" ? "warning" : "issue"
  return issue.severity === "critical" ? "issue" : "warning"
}

export function countLevels(issues: Pick<ReportIssue, "rule" | "severity">[]) {
  let issueCount = 0
  let warnings = 0
  for (const i of issues) {
    if (levelOf(i) === "issue") issueCount++
    else warnings++
  }
  return { issues: issueCount, warnings }
}
