import type { OgRow } from "@overseer/checks/og"
import type { PsiResult } from "@overseer/checks/psi"
import type { Platform, Trackers, TrackingSummary } from "@overseer/checks/tracking"
import type { CheckFinding } from "@overseer/checks"
import type { CheckResult } from "@overseer/supertool-kit/proposals/types.ts"

export type AuditStatus = "queued" | "running" | "done" | "failed"

export interface SocialProfiles {
  profiles: Record<string, string>
  blocked: boolean
}

export interface PageSeo {
  title: string
  description: string
  canonical: string
  robots: string
  ogTitle: string
  ogImage: string
  h1Count: number
  lang: string
  jsonLdTypes: string[]
}

export type PageFinding = Pick<CheckFinding, "rule" | "title" | "category" | "severity" | "message" | "fix" | "selector">

/** What /api/scan/page returns for one page. The browser collects these and sends them to finish. */
export interface PageScan {
  url: string
  finalUrl: string
  title: string
  status: number | null
  error?: string
  seo?: PageSeo
  findings: PageFinding[]
  checks: Record<string, CheckResult>
  social?: SocialProfiles
  trackers?: Trackers
  images: number
  missingAlt: number
  /** Home page only. */
  platform?: Platform
  og?: OgRow[]
  links?: string[]
}

export interface SiteFiles {
  robotsText: string
  robots: boolean
  sitemap: boolean
  llms: boolean
}

/** Findings grouped by rule, so 50 pages with the same problem are one line. */
export interface GroupedFinding {
  rule: string
  title: string
  category: string
  severity: "critical" | "warning" | "info"
  message: string
  fix?: string
  count: number
  pages: string[]
}

/** Stored as audit_data. The first block matches the original Supertool, so old and new audits look the same. */
export interface AuditData {
  url: string
  host: string
  platform: string[]
  server: string | null
  pageCount: number
  tracking: TrackingSummary
  siteChecks: { robots: boolean; sitemap: boolean; llms: boolean }
  robotsText?: string
  schemaAgg: Record<string, number>
  results: { url: string; title: string | null; status: number | null; seo?: Partial<PageSeo>; error?: string }[]
  seoSummary: { pages: number; missingTitle: number; missingDescription: number; errors: number }
  assets: { images: number; missingAlt: number }
  /** Only on audits made in Overseer. */
  findings?: GroupedFinding[]
  og?: OgRow[]
  /** Steps that could not run, in plain words. */
  notes?: string[]
}

export interface ChecklistData {
  codeChecks: Record<string, CheckResult>
  geminiDesktop: Record<string, CheckResult> | null
  geminiMobile: Record<string, CheckResult> | null
}

export type PsiSide = { scores: PsiResult["scores"]; metrics: Record<string, string | null> }
export type PageSpeedData = { mobile: PsiSide | null; desktop: PsiSide | null }

export interface Scores {
  mobile_experience: number
  clear_cta: number
  design_content: number
  seo_basics: number
  page_speed: number
  gmb_reviews: number
  trust_signals: number
  booking: number
  hipaa_ada: number
  seo_psi: number
  total: number
}
