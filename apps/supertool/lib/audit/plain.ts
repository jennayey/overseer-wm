import { pageNames, plainWords } from "@overseer/checks/plain"
import type { CheckResult } from "@overseer/supertool-kit/proposals/types.ts"
import type { Tier } from "./scoring.ts"
import type { AuditData, ChecklistData, GroupedFinding, Scores } from "./types.ts"

/**
 * Plain words for the report PDF, which people without a technical background read.
 * The screens keep the exact names and details.
 */

export const PLAIN_TIER: Record<Tier, string> = { healthy: "In good shape", leaking: "Needs some work", critical: "Needs a lot of work" }

export const PLAIN_AREAS: Record<Exclude<keyof Scores, "total">, [name: string, about: string]> = {
  mobile_experience: ["Using it on a phone", "Easy to read, use and make contact on a phone"],
  clear_cta: ["Clear next step", "An obvious button to book or call"],
  design_content: ["Design and content", "Looks modern, with nothing out of date"],
  seo_basics: ["Search result text", "A good title and summary for Google"],
  page_speed: ["Speed", "How fast it opens on a phone"],
  gmb_reviews: ["Reviews and social media", "Shows reviews and links to social pages"],
  trust_signals: ["Trust", "Qualifications, reviews and real team photos"],
  booking: ["Booking", "Online booking, or at least a contact form"],
  hipaa_ada: ["Privacy and access", "Basics of the US rules on health privacy (HIPAA) and disability access (ADA)"],
  seo_psi: ["Google's search check", "Google's own test of how easy the site is to find"],
}

interface PlainCheck {
  name: string
  why: string
  /** What was found when it failed. Left out: the check's own words. */
  found?: (detail: string) => string
}

const pick = (detail: string, options: [RegExp, string][], otherwise: string) => options.filter(([re]) => re.test(detail)).map(([, text]) => text).join(" ") || otherwise

const CHECKS: Record<string, PlainCheck> = {
  ssl: { name: "Secure connection", why: "Browsers warn visitors away from sites that are not secure.", found: () => "The site does not use a secure (https) address." },
  copyrightYear: { name: "Up-to-date copyright year", why: "An old year makes the business look inactive.", found: (d) => `The page still shows ${/\d{4}/.exec(d)?.[0] ?? "an old year"}.` },
  privacyPolicy: { name: "Privacy policy", why: "Visitors and the law expect to see how their details are used.", found: () => "We found no link to a privacy policy." },
  contactForm: { name: "Contact form", why: "Some people prefer to write instead of calling.", found: () => "We found no contact form." },
  onlineBooking: { name: "Online booking", why: "People can book at any hour, without calling.", found: () => "Visitors cannot book online." },
  socialLinks: {
    name: "Social media links",
    why: "Social pages help people get to know and trust the business.",
    found: (d) => (/found links to: (.+?)(\s*\(|$)/i.test(d) ? `The site only links to ${/found links to: (.+?)(\s*\(|$)/i.exec(d)![1]}.` : "We found no links to social media pages."),
  },
  reviewsOnSite: { name: "Customer reviews", why: "Reviews help new customers decide.", found: () => "We found no reviews on the site." },
  metaQuality: {
    name: "Search result text",
    why: "This title and summary are what people read on Google before they click.",
    found: (d) =>
      pick(
        d,
        [
          [/title (is too|just says)/i, "The page title says too little."],
          [/meta description/i, "The summary for Google is missing or too short."],
          [/no city/i, "The city or state is not mentioned."],
        ],
        "The title or summary needs work.",
      ),
  },
  schemaMarkup: { name: "Business details for search engines", why: "Hidden labels in the page (called schema) tell Google what the business is and where.", found: () => "The page has none of these labels." },
  accessibility: {
    name: "Access for people with disabilities",
    why: "Blind visitors use software that reads the page aloud, including picture descriptions.",
    found: (d) => pick(d, [[/lang/i, "The page does not say which language it is in."], [/alt text/i, `Only ${/\d+%/.exec(d)?.[0] ?? "some"} of pictures have a written description.`]], "Some basics are missing."),
  },
  outdatedContent: { name: "Fresh content", why: "Old content makes people doubt the rest.", found: (d) => pick(d, [[/covid|pandemic/i, "There is still COVID information on the page."], [/2 years|dates/i, "Some dates are more than 2 years old."]], "Some content is out of date.") },
  pageSpeed: { name: "Speed on phones", why: "Many people leave when a page opens slowly.", found: (d) => `Google gives it ${/\d+(?=\/100)/.exec(d)?.[0] ?? "a low score"}${/\d+\/100/.test(d) ? " out of 100" : ""}.` },
  ctaVisibility: { name: "Clear button to book or call", why: "Visitors should see the next step right away." },
  trustSignals: { name: "Signs of trust", why: "Qualifications, reviews and results show that the business is good." },
  designQuality: { name: "Modern design", why: "People judge a business by how its site looks." },
  mobileExperience: { name: "Easy to use on a phone", why: "Many visitors come from a phone." },
  heroSection: { name: "Clear first impression", why: "The top of the page should say what the business does, and for whom." },
  teamPhotos: { name: "Real team photos", why: "Real faces build more trust than stock pictures." },
}

const sentence = (id: string) => {
  const words = id.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").trim().toLowerCase()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

export interface PlainResults {
  fix: [name: string, found: string, why: string][]
  good: string[]
  unsure: [name: string, found: string][]
}

/** Every check once, with what was seen on a computer and on a phone put together. */
export function plainChecks(checklist: ChecklistData | null): PlainResults {
  const out: PlainResults = { fix: [], good: [], unsure: [] }
  const seen: Record<string, { where: string; check: CheckResult }[]> = {}
  for (const [where, group] of [["", checklist?.codeChecks], ["On a computer", checklist?.geminiDesktop], ["On a phone", checklist?.geminiMobile]] as const)
    for (const [id, check] of Object.entries(group ?? {})) if (check && typeof check === "object") (seen[id] ??= []).push({ where, check })
  for (const [id, all] of Object.entries(seen)) {
    const plain = CHECKS[id]
    const name = plain?.name ?? (all.find((a) => a.check.label)?.check.label || sentence(id))
    // Say where only when the check looked at both.
    const say = (list: typeof all) => list.map((a) => `${a.where && all.length > 1 ? `${a.where}: ` : ""}${plain?.found && a.check.pass === false ? plain.found(a.check.detail ?? "") : plainWords(a.check.detail ?? "")}`).join("\n")
    const failed = all.filter((a) => a.check.pass === false)
    if (failed.length) out.fix.push([name, say(failed), plain?.why ?? ""])
    else if (all.some((a) => a.check.pass === true)) out.good.push(name)
    else out.unsure.push([name, say(all)])
  }
  return out
}

export const PLAIN_LEVEL = { critical: "Important", warning: "Medium", info: "Small" } as const

export function plainWhere(f: GroupedFinding, a: AuditData): string {
  if (f.rule.startsWith("tracking-")) return "Whole site"
  if (f.pages.length > 1 && f.pages.length >= a.pageCount) return `All ${a.pageCount} pages`
  return pageNames(f.pages).join("\n")
}
