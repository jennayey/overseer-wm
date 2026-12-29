import type { ChecklistData, PageSpeedData, Scores } from "./types.ts"

/**
 * The 20-point score, moved from the original Supertool with the same rules, so new audits
 * can be compared with old ones.
 */

export const SCORE_CATEGORIES: { key: Exclude<keyof Scores, "total">; label: string; max: number; hint: string }[] = [
  { key: "mobile_experience", label: "Mobile experience", max: 3, hint: "Easy to use and contact on a phone" },
  { key: "clear_cta", label: "Clear call to action", max: 3, hint: "An obvious way to book or call" },
  { key: "design_content", label: "Design and content", max: 2, hint: "Looks current, with no outdated content" },
  { key: "seo_basics", label: "SEO basics", max: 2, hint: "Good title and description" },
  { key: "page_speed", label: "Page speed", max: 2, hint: "PageSpeed mobile score" },
  { key: "gmb_reviews", label: "Reviews and profiles", max: 2, hint: "Reviews shown, social profiles linked" },
  { key: "trust_signals", label: "Trust signals", max: 2, hint: "Credentials, testimonials, real team photos" },
  { key: "booking", label: "Booking", max: 2, hint: "Online scheduling, or at least a form" },
  { key: "hipaa_ada", label: "HIPAA and ADA basics", max: 1, hint: "HTTPS, privacy policy, accessibility basics" },
  { key: "seo_psi", label: "PageSpeed SEO score", max: 1, hint: "80 or higher" },
]

export type Tier = "healthy" | "leaking" | "critical"

export function tierOf(total: number): { tier: Tier; label: string; action: string } {
  if (total >= 15) return { tier: "healthy", label: "Healthy", action: "Pitch extra services" }
  if (total >= 11) return { tier: "leaking", label: "Leaking revenue", action: "Pitch targeted fixes" }
  return { tier: "critical", label: "Critical", action: "Make a full proposal" }
}

export function computeScores(checklist: ChecklistData, speed: PageSpeedData | null): Scores {
  const code = checklist.codeChecks
  const desktop = checklist.geminiDesktop ?? {}
  const mobile = checklist.geminiMobile ?? {}
  const perf = speed?.mobile?.scores.performance ?? null
  const seo = speed?.mobile?.scores.seo ?? null
  const ok = (c?: { pass: boolean | null }) => c?.pass === true
  const says = (c: { detail?: string } | undefined, re: RegExp) => re.test(c?.detail ?? "")

  // Without a visual check, the mobile speed score stands in for the whole category.
  let mobileExperience = +ok(mobile.mobileExperience) + +ok(mobile.ctaVisibility) + +(perf !== null && perf >= 50)
  if (!mobile.mobileExperience && !mobile.ctaVisibility && perf !== null) mobileExperience = perf >= 80 ? 3 : perf >= 50 ? 2 : perf >= 25 ? 1 : 0

  let cta = ok(desktop.ctaVisibility) ? 2 : says(desktop.ctaVisibility, /visible|prominent|clear/i) ? 1 : 0
  if (ok(code.onlineBooking)) cta += 1
  if (!desktop.ctaVisibility) cta += +ok(code.contactForm) + +ok(code.onlineBooking)

  let design = +ok(code.copyrightYear) + 0.5 * +ok(code.outdatedContent) + 0.5 * +ok(desktop.designQuality)
  if (!desktop.designQuality && ok(code.copyrightYear) && ok(code.outdatedContent)) design = 2

  const metaIssues = (code.metaQuality?.detail ?? "").split(". ").filter(Boolean).length
  const seoBasics = ok(code.metaQuality) ? 2 : metaIssues <= 1 ? 1 : 0

  const reviews = +ok(code.reviewsOnSite) + +ok(code.socialLinks) + 0.5 * +(ok(desktop.trustSignals) && says(desktop.trustSignals, /review|testimonial|google|rating/i))
  const trust = +ok(desktop.trustSignals) + 0.5 * (+ok(code.reviewsOnSite) + +ok(code.socialLinks) + +ok(desktop.teamPhotos))

  const s = {
    mobile_experience: Math.min(mobileExperience, 3),
    clear_cta: Math.min(cta, 3),
    design_content: Math.min(Math.round(design), 2),
    seo_basics: seoBasics,
    page_speed: perf === null ? 0 : perf >= 50 ? 2 : perf >= 25 ? 1 : 0,
    gmb_reviews: Math.min(Math.round(reviews), 2),
    trust_signals: Math.min(Math.round(trust), 2),
    booking: ok(code.onlineBooking) ? 2 : ok(code.contactForm) ? 1 : 0,
    hipaa_ada: +(ok(code.ssl) && ok(code.privacyPolicy) && ok(code.accessibility)),
    seo_psi: +(seo !== null && seo >= 80),
  }
  return { ...s, total: Object.values(s).reduce((a, b) => a + b, 0) }
}
