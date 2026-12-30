import type { ProposalType } from "@overseer/supertool-kit/proposals/types.ts"

/** The form next to the preview. Everything else is edited by clicking on it in the preview. */
export interface FormField {
  key: string
  label: string
  rows?: number
  hint?: string
  placeholder?: string
}
export interface FormGroup {
  title: string
  /** Only shown while this section is on. */
  section?: string
  fields: FormField[]
}

const HELPS = "How it helps"
const PARAS = "Leave an empty line between paragraphs."

export const ORGANIC_FIELDS: FormField[] = [
  { key: "orgCsTitle", label: "Title" },
  { key: "orgCsSubtitle", label: "Subtitle", placeholder: "WELLNESS · ORGANIC SOCIAL · JUNE-SEPT 2026" },
  { key: "orgCsDescription", label: "Description", rows: 3 },
]

export const FORM: Record<ProposalType, FormGroup[]> = {
  audit: [
    {
      title: "Client",
      fields: [
        { key: "clientName", label: "Client name" },
        { key: "clientLocation", label: "Location", placeholder: "San Diego, CA" },
        { key: "preparedBy", label: "Prepared by", hint: "Used when no partner is picked." },
        { key: "proposalDate", label: "Date" },
      ],
    },
    {
      title: "Executive summary",
      fields: [
        { key: "execHeading", label: "Heading" },
        { key: "execParagraphs", label: "Text", rows: 6, hint: PARAS },
        { key: "execCallout", label: "Callout", rows: 3 },
      ],
    },
    {
      title: "Social media",
      section: "socialMedia",
      fields: [
        { key: "smCards", label: "Cards", rows: 5, hint: "One per line: Title | Description" },
        { key: "smHowItHelps", label: HELPS, rows: 5, hint: PARAS },
      ],
    },
    {
      title: "Website improvement",
      section: "website",
      fields: [
        { key: "mockupBefore", label: "Before", rows: 5, hint: "One item per line." },
        { key: "mockupAfter", label: "After", rows: 5, hint: "One item per line." },
        { key: "webMobileScoreDesc", label: "Mobile score text", rows: 2 },
        { key: "webDesktopScoreDesc", label: "Desktop score text", rows: 2 },
        { key: "webHowItHelps", label: HELPS, rows: 5, hint: PARAS },
      ],
    },
    {
      title: "SEO",
      section: "seo",
      fields: [
        { key: "seoServices", label: "Services", rows: 5, hint: "One per line: Label | Title | Description" },
        { key: "seoHowItHelps", label: HELPS, rows: 5, hint: PARAS },
      ],
    },
    {
      title: "Paid ads",
      section: "paidAds",
      fields: [
        { key: "adsServices", label: "Services", rows: 5, hint: "One per line: Label | Title | Description" },
        { key: "adsHowItHelps", label: HELPS, rows: 5, hint: PARAS },
      ],
    },
    { title: "CRM", section: "crm", fields: [{ key: "crmFeatures", label: "Features", rows: 5, hint: "One per line: Title | Description" }] },
    { title: "Organic case study", section: "organicCaseStudy", fields: ORGANIC_FIELDS },
    {
      title: "Pricing",
      fields: [
        { key: "investmentIntro", label: "Intro", rows: 2 },
        { key: "investmentItems", label: "Items", rows: 5, hint: "One per line: Item | Price", placeholder: "Website redesign | $3,500" },
        { key: "pricingNotes", label: "Notes", rows: 2 },
      ],
    },
    { title: "Next steps", fields: [{ key: "nextSteps", label: "Steps", rows: 4, hint: "One per line." }] },
  ],
  website: [
    {
      title: "Business",
      fields: [
        { key: "businessName", label: "Business name" },
        { key: "profileUrl", label: "Profile link", placeholder: "Facebook page, Google Business, etc." },
        { key: "contactEmail", label: "Contact email" },
        { key: "preparedBy", label: "Prepared by", hint: "Used when no partner is picked." },
        { key: "proposalDate", label: "Date" },
      ],
    },
    { title: "Organic case study", section: "organicCaseStudy", fields: ORGANIC_FIELDS },
    { title: "Pricing notes", section: "pricing", fields: [{ key: "pricingNotes", label: "Notes", rows: 2 }] },
  ],
  ads: [
    {
      title: "Client",
      fields: [
        { key: "clientName", label: "Client name" },
        { key: "preparedFor", label: "Prepared for" },
        { key: "coverLabel", label: "Cover label" },
        { key: "coverSubtitle", label: "Cover subtitle", rows: 2 },
        { key: "channel", label: "Channel" },
        { key: "proposalDate", label: "Date" },
      ],
    },
  ],
}
