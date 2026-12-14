import type { SpellLists } from "@/lib/spell-settings"

export type Severity = "critical" | "warning" | "info"
export type Category =
  | "links"
  | "content"
  | "style"
  | "accessibility"
  | "seo"
  | "errors"

/** A single problem found on a single page. */
export interface Finding {
  rule: string
  title: string
  category: Category
  severity: Severity
  message: string
  page: string
  selector?: string
  snippet?: string
  fix?: string
  /** For typo findings: the flagged word, so it can be ignored from the report. */
  word?: string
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
  mode: "single" | "crawl"
  maxPages: number
  ignoreWords: string[]
  /** Missing on scans saved before spell settings existed. */
  spellLists?: SpellLists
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
  score: number
}
