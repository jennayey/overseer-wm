/** The business checklist: automatic checks on the page's code, and visual checks Gemini does on screenshots. */

export interface ChecklistItem {
  id: string
  label: string
  type: "code" | "gemini"
  enabled: boolean
  /** What a code check does, or what Gemini should look for. */
  text: string
}

export interface Industry {
  id: string
  name: string
  /** Notes about this kind of business, given to the AI for audits and proposals. */
  context: string
  /** Checks added on top of the shared checklist. */
  items: ChecklistItem[]
}

export const DEFAULT_CHECKLIST: ChecklistItem[] = [
  {
    "id": "ssl",
    "label": "SSL Certificate",
    "type": "code",
    "enabled": true,
    "text": "Checks if the site uses HTTPS"
  },
  {
    "id": "copyrightYear",
    "label": "Copyright Year",
    "type": "code",
    "enabled": true,
    "text": "Checks if the copyright year is current or last year"
  },
  {
    "id": "privacyPolicy",
    "label": "Privacy Policy",
    "type": "code",
    "enabled": true,
    "text": "Detects a privacy policy link on the page"
  },
  {
    "id": "contactForm",
    "label": "Contact Form",
    "type": "code",
    "enabled": true,
    "text": "Detects a contact form with name/email/phone fields"
  },
  {
    "id": "onlineBooking",
    "label": "Online Booking",
    "type": "code",
    "enabled": true,
    "text": "Detects booking/scheduling widgets (Calendly, Zocdoc, NexHealth, etc.)"
  },
  {
    "id": "socialLinks",
    "label": "Social Media Links",
    "type": "code",
    "enabled": true,
    "text": "Looks for links to the business's social profiles on every scanned page"
  },
  {
    "id": "reviewsOnSite",
    "label": "Reviews on Site",
    "type": "code",
    "enabled": true,
    "text": "Detects reviews or testimonials section on the page"
  },
  {
    "id": "metaQuality",
    "label": "SEO Meta Quality",
    "type": "code",
    "enabled": true,
    "text": "Checks title length, meta description length, and location presence"
  },
  {
    "id": "schemaMarkup",
    "label": "Schema Markup",
    "type": "code",
    "enabled": true,
    "text": "Checks for JSON-LD structured data on the page"
  },
  {
    "id": "accessibility",
    "label": "Accessibility Basics",
    "type": "code",
    "enabled": true,
    "text": "Checks for lang attribute and image alt text coverage (80%+)"
  },
  {
    "id": "outdatedContent",
    "label": "Content Freshness",
    "type": "code",
    "enabled": true,
    "text": "Flags COVID content and blog dates older than 2 years"
  },
  {
    "id": "ctaVisibility",
    "label": "CTA Visibility",
    "type": "gemini",
    "enabled": true,
    "text": "Is there a clear, prominent call-to-action button (like \"Book Now\", \"Call Us\", \"Schedule\", \"Get Started\") visible without scrolling? Is it in the hero/header area?"
  },
  {
    "id": "trustSignals",
    "label": "Trust Signals",
    "type": "gemini",
    "enabled": true,
    "text": "Does the site show credentials, certifications, before-and-after galleries, or customer testimonials? Team photos are judged by a separate check, so do not comment on stock vs real team photos here."
  },
  {
    "id": "designQuality",
    "label": "Design Quality",
    "type": "gemini",
    "enabled": true,
    "text": "Does the site look modern and professional, or does it appear outdated (old design patterns, cluttered layout, dated typography)?"
  },
  {
    "id": "mobileExperience",
    "label": "Mobile Experience",
    "type": "gemini",
    "enabled": true,
    "text": "Only evaluate if this is a mobile viewport. Is there a visible tap-to-call button? Is the navigation mobile-friendly? Could a user book or contact in 2 taps?"
  },
  {
    "id": "heroSection",
    "label": "Hero Section",
    "type": "gemini",
    "enabled": true,
    "text": "Is the hero section compelling? Does it clearly communicate what the business does and for whom?"
  }
]

/** Code checks that exist. A custom code item with any other id has nothing to run it. */
export const CODE_CHECK_IDS = DEFAULT_CHECKLIST.filter((i) => i.type === "code").map((i) => i.id)

export const hasNoCheck = (item: ChecklistItem) => item.type === "code" && !CODE_CHECK_IDS.includes(item.id)

/** Accepts saved or posted items, including the original Supertool's shape (description and instruction). */
export function cleanChecklist(input: unknown): ChecklistItem[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  const out: ChecklistItem[] = []
  for (const raw of input.slice(0, 100)) {
    const id = String(raw?.id ?? "").trim().slice(0, 60)
    const label = String(raw?.label ?? "").trim().slice(0, 120)
    if (!/^[\w-]+$/.test(id) || !label || seen.has(id) || (raw.type !== "code" && raw.type !== "gemini")) continue
    seen.add(id)
    out.push({ id, label, type: raw.type, enabled: raw.enabled !== false, text: String(raw.text ?? raw.instruction ?? raw.description ?? "").trim().slice(0, 1500) })
  }
  return out
}

/**
 * The checks for one audit. Industry items are added to the shared list, and win when both have
 * the same id. (The original replaced the whole list, which silently dropped the code checks.)
 */
export function mergeChecklist(base: ChecklistItem[], industry: ChecklistItem[]): ChecklistItem[] {
  const own = new Map(industry.map((i) => [i.id, i]))
  return [...base.map((i) => own.get(i.id) ?? i), ...industry.filter((i) => !base.some((b) => b.id === i.id))]
}
