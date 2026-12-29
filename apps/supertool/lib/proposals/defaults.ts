import type { CaseStudy, Fields, ProposalData, ProposalSite, ProposalType } from "./types.ts"

export const SECTION_LABELS: Record<ProposalType, { key: string; label: string; on: boolean }[]> = {
  audit: [
    { key: "socialMedia", label: "Social media", on: true },
    { key: "website", label: "Website improvement", on: true },
    { key: "seo", label: "SEO", on: true },
    { key: "paidAds", label: "Paid ads", on: true },
    { key: "crm", label: "CRM", on: true },
    { key: "organicCaseStudy", label: "Organic case study", on: false },
  ],
  website: [
    { key: "websiteContents", label: "What your website will include", on: true },
    { key: "benefits", label: "How it will help your business", on: true },
    { key: "pricing", label: "Pricing and packages", on: true },
    { key: "organicCaseStudy", label: "Organic case study", on: false },
  ],
  ads: [
    { key: "strategyGlance", label: "Strategy at a glance", on: true },
    { key: "strategy", label: "01 The strategy", on: true },
    { key: "funnel", label: "02 Funnel and benchmarks", on: true },
    { key: "budget", label: "03 Budget and track record", on: true },
    { key: "proof", label: "04 Proof from Ads Manager", on: true },
  ],
}

/**
 * Starting text of a paid ads proposal. The team's own wording and results are kept in the
 * database (config "ads_defaults"), not in this public repository.
 */
export const ADS_DEFAULTS: Record<string, string> = {
  coverLabel: "PAID ADS STRATEGY PROPOSAL",
  clientName: "",
  coverSubtitle: "Meta advertising for a steady, predictable flow of leads.",
  preparedFor: "",
  channel: "Facebook + Instagram",
  p2Eyebrow: "STRATEGY AT A GLANCE",
  p2Title: "A predictable pipeline,\nnot luck.",
  p2Intro: "Ads put your best work in front of local customers every day, so the lead flow is something you control.",
  stat1Label: "SERVICE AREA", stat1Value: "15-30", stat1Unit: "mi", stat1Desc: "Around your location.",
  stat2Label: "AUDIENCE", stat2Value: "Local", stat2Unit: "", stat2Desc: "People most likely to buy.",
  stat3Label: "BUDGET", stat3Value: "$0", stat3Unit: "/day", stat3Desc: "Set the daily budget here.",
  stat4Label: "FOLLOW-UP", stat4Value: "5", stat4Unit: "min", stat4Desc: "Automated text to every lead.",
  whyHeading: "Why Meta ads work",
  why1Label: "LOCAL\nTARGETING", why1Title: "Only the areas that pay.", why1Desc: "Ads reach people in the areas you serve.",
  why2Label: "VISUAL PROOF\n& TRUST", why2Title: "Show the work.", why2Desc: "Real photos and videos of your work build trust before the first call.",
  why3Label: "PREDICTABLE\nPIPELINE", why3Title: "A tap you control.", why3Desc: "Turn the budget up when you have room and down when the calendar is full.",
  p3Eyebrow: "01 - THE STRATEGY",
  p3Title: "Reach the right people.\nGive them a reason to act.",
  objectiveLabel: "CAMPAIGN OBJECTIVE", objectiveTitle: "Lead generation with in-app lead forms.", objectiveDesc: "Forms fill in the person's details and keep them in the app. Fewer steps, more completed leads.",
  targetLabel: "TARGETING", targetTitle: "Your service area, broad interests.", targetDesc: "Interests are a starting signal, then the campaign learns from who engages.",
  creativeHeading: "Creative & messaging",
  creative1Label: "PROBLEM", creative1Quote: '"Name the problem your customer wants solved."',
  creative2Label: "RESULT", creative2Quote: '"Show the result they want."',
  formatsLabel: "AD FORMATS", formatsTitle: "Carousels and short videos.", formatsDesc: "Before and after carousels, plus a 30 to 60 second video of the owner.",
  offerLabel: "THE OFFER", offerTitle: "Free consultation.", offerDesc: "Or a seasonal offer.",
  p4Eyebrow: "02 - FUNNEL & BENCHMARKS",
  p4Title: "Leads go cold in minutes.\nOurs won't.",
  step1Num: "STEP 1", step1Title: "Form submitted", step1Desc: "The person fills out the lead form.",
  step2Num: "STEP 2", step2Title: "Synced to CRM", step2Desc: "Connected directly to your CRM.",
  step3Num: "STEP 3", step3Title: "Instant text", step3Desc: "Automated SMS within 5 minutes.",
  step4Num: "STEP 4", step4Title: "Visit booked", step4Desc: "The person books a time.",
  speedLabel: "WHY SPEED MATTERS", speedTitle: "Fast replies book more visits.", speedDesc: "Automation makes a quick reply possible without adding work.",
  benchHeading: "Benchmarks",
  benchmarkRows: "Click-Through Rate | Add benchmark | People who see the ad and click it.\nCost Per Lead | Add benchmark | What one lead costs on average.\nConversion Rate | Add benchmark | Clicks that turn into submitted forms.",
  p5Eyebrow: "03 - BUDGET & TRACK RECORD",
  p5Title: "Start focused.\nScale on proof.",
  monthlyLabel: "MONTHLY", monthlyValue: "$0", dailyLabel: "DAILY", dailyValue: "$0",
  buysLabel: "WHAT IT BUYS", buysTitle: "Add the expected leads.", buysDesc: "We start with one ad set, so every lead teaches the same campaign. Budget scales as cost per lead proves out.",
  lowerLabel: "WHY NOT LOWER", lowerTitle: "Too little budget slows learning.", lowerDesc: "Underfunded campaigns take longer to find the right people.",
  usPerfEyebrow: "OUR CAMPAIGNS", usPerfRows: "Industry | Industry average | Our result",
  phPerfEyebrow: "MORE CAMPAIGNS", phPerfRows: "Industry | Industry average | Our result",
  p6Eyebrow: "04 - PROOF FROM ADS MANAGER",
  shot1Label: "CAMPAIGN 1", shot1Price: "", shot2Label: "CAMPAIGN 2", shot2Price: "", shot3Label: "CAMPAIGN 3", shot3Price: "",
  shot4Label: "CAMPAIGN 4", shot4Price: "", shot5Label: "CAMPAIGN 5", shot5Price: "",
}

/** Business types offered on a new website proposal. */
export const WEBSITE_INDUSTRIES = [
  "Restaurant / Food Service", "Salon / Barbershop", "General Contractor", "Plumber", "Electrician", "HVAC", "Landscaping",
  "Cleaning Service", "Auto Repair", "Dental / Medical Practice", "Law Firm", "Real Estate Agent", "Fitness / Gym",
  "Pet Services", "Photography", "Consulting", "Retail / E-commerce", "Nonprofit", "Other",
]

/** "https://www.bright-smile.com" becomes "Bright Smile". People confirm it before AI writes anything. */
export function guessClientName(url: string): string {
  let host = url
  try {
    host = new URL(url).hostname
  } catch {}
  const domain = host.replace(/^www\./i, "").replace(/\.(com|net|org|co|io|us|biz|info)(\.[a-z]{2})?$/i, "").split(".")[0]
  return domain
    .replace(/-/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

/** Failed checks of the audit, used as findings until the AI writes better ones. */
export function findingsFromChecks(site: ProposalSite | null | undefined): { title: string; description: string }[] {
  const out: { title: string; description: string }[] = []
  const groups = [site?.checklist_data?.codeChecks, site?.checklist_data?.geminiDesktop]
  for (const group of groups) {
    for (const [key, check] of Object.entries(group ?? {})) {
      if (check?.pass !== false) continue
      const title = check.label || key.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase()).trim()
      if (!out.some((f) => f.title.toLowerCase() === title.toLowerCase())) out.push({ title, description: check.detail || "" })
    }
  }
  return out.slice(0, 8)
}

export function newProposalData(
  type: ProposalType,
  opts: { site?: ProposalSite | null; partnerId?: string | null; cases?: CaseStudy[]; adsDefaults?: Record<string, string>; now?: Date } = {},
): ProposalData {
  const now = opts.now ?? new Date()
  const longDate = now.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })
  const sections = Object.fromEntries(SECTION_LABELS[type].map((s) => [s.key, s.on]))
  const base: ProposalData = { version: 1, fields: {}, sections, partnerId: opts.partnerId ?? null, selectedCases: [], failedSections: [] }

  if (type === "ads") {
    base.fields = { ...ADS_DEFAULTS, ...opts.adsDefaults, proposalDate: now.toLocaleDateString("en-US", { year: "numeric", month: "long" }) }
    base.screenshots = {}
    return base
  }
  if (type === "website") {
    base.fields = { businessName: "", industry: "", profileUrl: "", proposalDate: longDate }
    base.showMockups = true
    return base
  }
  const cases = (opts.cases ?? []).filter((c) => c.id)
  base.fields = {
    clientName: opts.site ? guessClientName(opts.site.url) : "",
    clientLocation: "",
    proposalDate: longDate,
    siteUrl: opts.site?.url ?? "",
    webFindings: findingsFromChecks(opts.site),
    caseStudies: Object.fromEntries(cases.map((c) => [c.id!, structuredClone(c)])),
  }
  base.selectedCases = cases.map((c) => c.id!)
  base.showMockups = false
  return base
}

/** Retargeting is left out of every paid ads section on purpose (a team rule from the original tool). */
export function isRetargeting(text: unknown): boolean {
  return typeof text === "string" && /re-?(?:target|market)ing/i.test(text)
}

/** Fixes known problems in proposals saved by older versions. */
export function cleanSavedProposal(data: ProposalData): ProposalData {
  const p = structuredClone(data)
  p.version = 1
  p.fields = p.fields && typeof p.fields === "object" ? p.fields : {}
  p.sections = p.sections && typeof p.sections === "object" ? p.sections : {}
  p.selectedCases = Array.isArray(p.selectedCases) ? p.selectedCases : []
  const f: Fields = p.fields
  if (typeof f.adsServices === "string") {
    f.adsServices = f.adsServices
      .split("\n")
      .filter((line: string) => line.trim() && !line.split("|").slice(0, 2).some(isRetargeting))
      .join("\n")
  }
  // Older versions could save "7.7ss" or "200msms".
  for (const [key, value] of Object.entries(f)) {
    if (!/^(mobile|desktop)MetricVal_/.test(key) || typeof value !== "string") continue
    const m = value.match(/^\s*(-?\d*\.?\d+)(\s*(ms|s))(\s*\3)+\s*$/i)
    if (m) f[key] = m[1] + m[3]
  }
  // Before the second mockup existed, the first one was shown on both pages.
  if (p.mockupUrl2 === undefined) p.mockupUrl2 = p.mockupUrl ?? null
  return p
}
