import type { SpellLists } from "@overseer/seekr-kit/spell-settings.ts"

import type { CheckFinding } from "@overseer/checks"
import type { OgRow } from "@overseer/checks/og"
import type { PsiResult } from "@overseer/checks/psi"
import type { Platform, Trackers, TrackingSummary } from "@overseer/checks/tracking"
import type { VisionResult } from "@overseer/checks/vision"

// Seekr uses the shared check output shape, so its findings match Supertool's.
export type { Category, Severity } from "@overseer/checks"

/** A single problem found on a single page. */
export interface Finding extends CheckFinding {
  page: string
  /** For typo findings: the flagged word, so it can be ignored from the report. */
  word?: string
}

/** Per page data from the shared checks, shown in the report's Site checks tab. */
export interface PageSeo {
  og: OgRow[]
  trackers: Trackers
  platform: Platform
  jsonLdTypes: string[]
}

/** Site level results: robots.txt, sitemap, PageSpeed, Gemini, tracking. */
export interface SiteChecks {
  robotsTxt: boolean
  sitemap: boolean
  llms: boolean
  aiBlocked: string[]
  psi?: PsiResult[]
  psiError?: string
  vision?: VisionResult[]
  visionError?: string
  tracking: TrackingSummary
  platforms: string[]
  server: string | null
}

export interface LinkRef {
  url: string
  selector: string
  text: string
}

export interface ValueSample {
  count: number
  selector: string
}

export interface StyleStats {
  elements: number
  colors: Record<string, ValueSample>
  backgrounds: Record<string, ValueSample>
  fonts: Record<string, ValueSample>
  fontSizes: Record<string, ValueSample>
  spacing: Record<string, ValueSample>
}

export interface PageResult {
  url: string
  finalUrl: string
  status: number | null
  title: string
  findings: Finding[]
  /** Same-site links to crawl next (no hash). */
  internalLinks: string[]
  /** Every http(s) link on the page, for status checks. */
  links: LinkRef[]
  /** Links with a #fragment that point to another page. */
  fragmentLinks: LinkRef[]
  /** Element ids and names that anchors can target. */
  anchorIds: string[]
  styles: StyleStats
  screenshot?: string
  durationMs: number
  error?: string
  seo?: PageSeo
}

export interface LinkStatus {
  url: string
  status: number | null
  ok: boolean
  /** true when the site blocks bots, so the link could not be verified. */
  unverified?: boolean
  finalUrl?: string
  error?: string
}

export interface ScanOptions {
  url: string
  /** verify: rescans only `pages` to check issues marked as fixed. */
  mode: "single" | "crawl" | "verify"
  maxPages: number
  pages?: string[]
  ignoreWords: string[]
  /** Missing on scans saved before spell settings existed. */
  spellLists?: SpellLists
  /** Checklist groups turned off for this scan (see checklist.ts in packages/seekr-kit). */
  disabledChecks?: string[]
}

/** A finding merged across every page it appears on. */
export interface ReportIssue extends Omit<Finding, "page"> {
  id: string
  pages: string[]
}

export interface Report {
  id: string
  startedAt: string
  finishedAt: string
  options: ScanOptions
  pages: PageResult[]
  issues: ReportIssue[]
  links: LinkStatus[]
  styles: StyleStats
  /** Old 0 to 100 score, only on scans saved before issue and warning counts. */
  score?: number
  /** Issue count (goal 0) and warnings count. Missing on older scans. */
  counts?: { issues: number; warnings: number }
  site?: SiteChecks
}

/** Fix tracker status for one issue on one site. An issue with no status is open. */
export type IssueState = "marked_fixed" | "verified" | "still_broken" | "ignored"

export interface IssueStatus {
  issueId: string
  status: IssueState
  byName: string | null
  updatedAt: string
  /** Pages the issue was on when it was marked, so a rescan knows where to look. */
  pages: string[]
  title: string
  message: string
}

/** What a saved scan changed in the fix tracker. */
export interface VerifyResult {
  verified: number
  stillBroken: number
}
