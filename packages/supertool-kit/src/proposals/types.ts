import type { Theme } from "./theme.ts"

export type ProposalType = "audit" | "website" | "ads"

export const PROPOSAL_TYPE_LABELS: Record<ProposalType, string> = {
  audit: "Audit proposal",
  website: "New website proposal",
  ads: "Paid ads proposal",
}

export interface CaseMetric {
  label: string
  value: string
  change: string
  from: string
}
export interface CaseStat {
  label: string
  value: string
  sub: string
  show: boolean
}
export interface CaseCampaign {
  variant: "before" | "after"
  label: string
  period: string
  stats: { label: string; value: string }[]
  result: { label: string; value: string; sublabel: string; cost: string; costLabel: string }
}
export type CaseType = "website" | "ads" | "organic"

/** A case study. Images are ids of pictures stored in Supertool. */
export interface CaseStudy {
  id?: string
  type: CaseType
  name: string
  meta: string
  beforeImage: string | null
  afterImage: string | null
  beforeLabel: string
  afterLabel: string
  metrics: CaseMetric[]
  testimonial: string
  description: string
  contentImage1: string | null
  contentImage2: string | null
  stats: CaseStat[]
  campaigns: CaseCampaign[]
}

export interface Partner {
  id: string
  name: string
  logoImageId: string | null
  theme: Theme
}

/**
 * The text of a proposal. Keys are the ones the original Supertool used, so imported proposals
 * open unchanged. Lists are stored as text: one row per line, columns split by "|".
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Fields = Record<string, any>

export interface ProposalData {
  version: 1
  fields: Fields
  /** Which optional sections are on. */
  sections: Record<string, boolean>
  partnerId: string | null
  selectedCases: string[]
  /** Image ids. */
  mockupUrl?: string | null
  mockupUrl2?: string | null
  clientLogoUrl?: string | null
  orgCsImage1?: string | null
  orgCsImage2?: string | null
  /** Paid ads proposal: shot1 to shot5, image ids. */
  screenshots?: Record<string, string>
  showMockups?: boolean
  hideDate?: boolean
  /** Sections the AI could not write; Retry only redoes these. */
  failedSections?: string[]
}

export interface CheckResult {
  label?: string
  pass: boolean | null
  detail?: string
  platforms?: string[]
  urls?: Record<string, string>
}

/** The parts of an audit a proposal shows. */
export interface ProposalSite {
  url: string
  industry_id?: string | null
  audit_data?: {
    platform?: string[]
    schemaAgg?: Record<string, number>
    tracking?: Record<string, unknown> & { ads?: Record<string, number>; metaPixel?: Record<string, number> }
    seoSummary?: unknown
  } | null
  checklist_data?: {
    codeChecks?: Record<string, CheckResult>
    geminiDesktop?: Record<string, CheckResult> | null
    geminiMobile?: Record<string, CheckResult> | null
  } | null
  pagespeed_data?: Record<"mobile" | "desktop", PsiData | null | undefined> | null
}

export interface PsiData {
  scores?: { performance?: number | null; accessibility?: number | null; seo?: number | null }
  metrics?: Record<string, string | number | null>
}

export interface RenderContext {
  site?: ProposalSite | null
  partner: Partner | null
  /** Filled while drawing: the default text shown for fields that are still empty, so edits can start from it. */
  defaults: Record<string, string>
}
