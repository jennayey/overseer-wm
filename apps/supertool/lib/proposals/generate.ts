import type { Fields, ProposalSite, ProposalType } from "@overseer/supertool-kit/proposals/types.ts"
import { isRetargeting } from "@overseer/supertool-kit/proposals/defaults.ts"

/** AI writing for proposals: one request per section, so a failed section can be retried alone. */

export const AI_SECTIONS = ["executiveSummary", "website", "socialMedia", "seo", "paidAds", "socialAudit", "crm", "introParagraphs", "whyWebsite", "contentsItems", "benefitsList"] as const
export type AiSection = (typeof AI_SECTIONS)[number]

export const AI_SECTION_LABELS: Record<AiSection, string> = {
  executiveSummary: "Executive summary",
  website: "Website",
  socialMedia: "Social media",
  seo: "SEO",
  paidAds: "Paid ads",
  socialAudit: "Social and ads audit",
  crm: "CRM",
  introParagraphs: "Introduction",
  whyWebsite: "Why a website",
  contentsItems: "Website contents",
  benefitsList: "Benefits",
}

export function sectionsToWrite(type: ProposalType, sections: Record<string, boolean>, fields: Fields): AiSection[] {
  if (type === "ads") return []
  if (type === "website")
    return [
      "introParagraphs",
      ...(fields.profileUrl ? [] : (["whyWebsite"] as const)),
      ...(sections.websiteContents ? (["contentsItems"] as const) : []),
      ...(sections.benefits ? (["benefitsList"] as const) : []),
    ]
  const optional = (["website", "socialMedia", "seo", "paidAds", "crm"] as const).filter((s) => sections[s])
  return ["executiveSummary", ...optional, "socialAudit"]
}

export interface GenerateInput {
  clientName: string
  location?: string
  /** Industry notes from Supertool's industries. */
  industryContext?: string
  /** Business type picked on a new website proposal. */
  industry?: string
  profileUrl?: string
  /** Names of the services being proposed. */
  services?: string[]
  site?: ProposalSite | null
}

export function buildPrompt(section: AiSection, input: GenerateInput): string {
  const { site } = input
  const mobile = site?.pagespeed_data?.mobile?.scores?.performance ?? "N/A"
  const desktop = site?.pagespeed_data?.desktop?.scores?.performance ?? "N/A"
  const issues = failedChecks(site)
  const json = (v: unknown) => JSON.stringify(v ?? [], null, 1).slice(0, 12_000)
  const industry = input.industryContext
    ? `The client's industry:\n${input.industryContext}\nUse its terms and concerns.`
    : input.industry
      ? `The client is a ${input.industry} business.`
      : `Work out the client's industry from their name${site?.url ? ` and website (${site.url})` : ""}, and use its terms: "patients" for healthcare, "clients" for law firms, "members" for gyms, and so on.`

  const base = `You are a professional proposal writer for a digital marketing agency. Write clear, confident, client-facing copy in the active voice. Never use em dashes: use commas, colons or parentheses. Keep paragraphs to 2 to 4 sentences. Refer to the client by name where it fits. Only state facts that are in the data below. Never invent numbers, reviews or problems.

Client: ${input.clientName || "the client"}
Location: ${input.location || "not given"}
${industry}

Respond ONLY with valid JSON.`

  switch (section) {
    case "executiveSummary":
      return `${base}

This is a growth proposal: services that improve the client's digital presence.
Website scan: ${json({ failedChecks: issues, pagespeedMobile: mobile, pagespeedDesktop: desktop })}
Services proposed: ${(input.services ?? []).join(", ")}

Keys:
{"heading": "8 to 12 words, without the client's name", "paragraphs": ["...", "...", "..."], "summaryCallout": "2 to 3 sentences on what the proposal covers and why it matters"}`
    case "socialMedia":
      return `${base}

We are proposing social media management. Social profiles linked from their website: ${json(site?.checklist_data?.codeChecks?.socialLinks)}

Keys:
{"smNarrative": ["paragraph", "paragraph"], "smCards": [{"title": "Short service title", "desc": "1 to 2 sentences"}], "howItHelps": ["paragraph", "paragraph"]}
smCards: 3 to 5 deliverables, such as a content calendar, community management or monthly reporting.`
    case "website":
      return `${base}

Scan of the client's current website:
- PageSpeed mobile: ${mobile}
- PageSpeed desktop: ${desktop}
- Failed checks: ${json(issues)}

Keys:
{"mobileScoreDesc": "one sentence on the mobile score", "desktopScoreDesc": "one sentence on the desktop score", "websiteFindings": [{"title": "Short label", "description": "2 to 4 sentences: the problem and why it matters"}], "mockupBefore": ["5 to 8 word problem"], "mockupAfter": ["5 to 8 word benefit"], "howItHelps": ["paragraph", "paragraph", "paragraph"]}
websiteFindings: 4 to 8, each based on a failed check above. If there are only 3 real problems, return 3.
mockupBefore and mockupAfter: 5 to 7 each. "After" mirrors "before".`
    case "seo":
      return `${base}

SEO scan:
- Schema types found: ${json(Object.keys(site?.audit_data?.schemaAgg ?? {}))}
- SEO summary: ${json(site?.audit_data?.seoSummary)}
- Failed checks: ${json(issues)}

Both keys are required:
{"seoServices": [{"label": "LOCAL SEO", "title": "One line benefit", "desc": "1 to 2 sentences on what this service delivers"}], "howItHelps": ["paragraph", "paragraph"]}
seoServices: 3 to 5 service categories with the label in capitals, such as TECHNICAL SEO, ON-PAGE SEO, SCHEMA MARKUP or GOOGLE BUSINESS PROFILE. No timelines.`
    case "paidAds":
      return `${base}

We are proposing paid advertising. Ad and analytics tags found on their website: ${json(site?.audit_data?.tracking ?? {})}
A missing tag does not prove they run no ads, so do not claim that.

Keys:
{"adsServices": [{"label": "Google Search Ads", "title": "Short benefit", "desc": "2 to 3 sentences"}], "howItHelps": ["paragraph", "paragraph"]}
adsServices: 3 to 5 services. Do NOT include retargeting or remarketing.`
    case "socialAudit":
      return `${base}

We are reviewing the client's social media and paid ads presence, based only on their website.
Tags found: ${json(site?.audit_data?.tracking ?? {})}
Social profile check: ${json(site?.checklist_data?.codeChecks?.socialLinks)}

Keys:
{"socialAuditStats": [{"label": "Social Platforms", "value": "2 Found"}], "socialAuditTable": [{"area": "Facebook Page", "observation": "Linked from the website"}]}
socialAuditStats: 3 to 5. socialAuditTable: 4 to 8 rows. We did not open the profiles, so say nothing about their activity or followers.`
    case "crm":
      return `${base}

We are proposing a CRM and automation platform.

Keys:
{"crmNarrative": ["paragraph", "paragraph"], "crmFeatures": [{"title": "Feature", "desc": "1 to 2 sentences"}], "crmCallout": "2 to 3 sentences on why a CRM matters in this industry", "crmCalloutLabel": "2 to 4 words in capitals"}
crmFeatures: 4 to 6, named for this industry. crmCalloutLabel examples: CLIENT CONFIDENTIALITY for law, MEMBER PRIVACY for fitness. Use HIPAA only for healthcare.`
    case "introParagraphs":
      return `${base}

This is a proposal for a new website. ${input.profileUrl ? `They have an online profile at ${input.profileUrl}.` : "They have no website."}
Write 2 to 3 short paragraphs on why this business needs a professional website.
Keys: {"text": "paragraph\\n\\nparagraph"}`
    case "whyWebsite":
      return `${base}

This is a proposal for a new website for a business that has none.
Write 3 to 4 reasons this type of business needs a website.
Keys: {"text": "Reason - explanation\\n\\nReason - explanation"}`
    case "contentsItems":
      return `${base}

This is a proposal for a new website. Write 6 to 8 pages or features it should have, with 2 to 3 sentences each.
Keys: {"text": "Feature - description\\n\\nFeature - description"}`
    case "benefitsList":
      return `${base}

This is a proposal for a new website. Write 5 to 6 benefits for this business, with 2 to 3 sentences each.
Keys: {"text": "Benefit - explanation\\n\\nBenefit - explanation"}`
  }
}

function failedChecks(site?: ProposalSite | null) {
  const out: { area: string; issue: string }[] = []
  for (const group of [site?.checklist_data?.codeChecks, site?.checklist_data?.geminiDesktop])
    for (const [key, check] of Object.entries(group ?? {})) if (check?.pass === false) out.push({ area: check.label || key, issue: check.detail || "" })
  return out
}

type Row = Record<string, unknown>
const text = (v: unknown) => (typeof v === "string" || typeof v === "number" ? noDash(String(v)).trim() : "")
/** "|" separates columns in the saved text. */
const cell = (v: unknown) => text(v).replace(/\s*[|\n]\s*/g, " ")
const paragraphs = (v: unknown) => (Array.isArray(v) ? v.map(text).filter(Boolean).join("\n\n") : text(v))
const lines = (v: unknown) => (Array.isArray(v) ? v.map(cell).filter(Boolean).join("\n") : text(v))
const rows = (v: unknown): Row[] => (Array.isArray(v) ? v.filter((r) => r && typeof r === "object") : [])

/** The team never uses em dashes, and models add them anyway. */
export function noDash(s: string): string {
  return s.replace(/(\d)\s*[\u2013\u2014]\s*(?=\d)/g, "$1-").replace(/\s*\u2014\s*/g, ", ").replace(/\u2013/g, "-")
}

/** Turns the AI's answer into proposal fields. Throws when nothing usable came back. */
export function fieldsFromAnswer(section: AiSection, answer: Row): Fields {
  // Gemini sometimes answers with snake_case or shorter names.
  const pick = (...names: string[]) => names.map((n) => answer[n] ?? answer[n.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)]).find((v) => v !== undefined)
  const helps = paragraphs(pick("howItHelps", "narrative"))
  const service = (r: Row) => [cell(r.label ?? r.category ?? r.name), cell(r.title ?? r.heading ?? r.label), cell(r.desc ?? r.description)]
  const out: Fields = {}
  switch (section) {
    case "executiveSummary":
      out.execHeading = text(pick("heading"))
      out.execParagraphs = paragraphs(pick("paragraphs"))
      out.execCallout = text(pick("summaryCallout"))
      break
    case "website":
      out.webMobileScoreDesc = text(pick("mobileScoreDesc"))
      out.webDesktopScoreDesc = text(pick("desktopScoreDesc"))
      out.webFindings = rows(pick("websiteFindings", "findings")).map((r) => ({ title: text(r.title), description: text(r.description ?? r.desc) })).filter((r) => r.title)
      out.webHowItHelps = helps
      out.mockupBefore = lines(pick("mockupBefore"))
      out.mockupAfter = lines(pick("mockupAfter"))
      break
    case "socialMedia":
      out.smNarrative = paragraphs(pick("smNarrative"))
      out.smCards = rows(pick("smCards", "cards")).map((r) => `${cell(r.title)}|${cell(r.desc ?? r.description)}`).join("\n")
      out.smHowItHelps = helps
      break
    case "seo":
      out.seoServices = rows(pick("seoServices", "services")).map((r) => service(r).join("|")).join("\n")
      out.seoHowItHelps = helps
      break
    case "paidAds":
      out.adsServices = rows(pick("adsServices", "services")).map(service).filter((s) => !isRetargeting(s[0]) && !isRetargeting(s[1])).map((s) => s.join("|")).join("\n")
      out.adsHowItHelps = helps
      break
    case "socialAudit":
      out.socialAuditStats = rows(pick("socialAuditStats")).map((r) => `${cell(r.label)}|${cell(r.value)}`).join("\n")
      out.socialAuditTable = rows(pick("socialAuditTable")).map((r) => `${cell(r.area)}|${cell(r.observation)}`).join("\n")
      break
    case "crm":
      out.crmNarrative = paragraphs(pick("crmNarrative"))
      out.crmFeatures = rows(pick("crmFeatures")).map((r) => `${cell(r.title)}|${cell(r.desc ?? r.description)}`).join("\n")
      out.crmCallout = text(pick("crmCallout"))
      out.crmCalloutLabel = text(pick("crmCalloutLabel"))
      break
    default:
      out[section] = text(pick("text"))
  }
  // An empty answer must not wipe text that is already there.
  for (const [k, v] of Object.entries(out)) if (!v || (Array.isArray(v) && !v.length)) delete out[k]
  if (!Object.keys(out).length) throw new Error("The AI returned nothing usable for this section.")
  return out
}
