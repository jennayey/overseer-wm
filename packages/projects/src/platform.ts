/** The dashboard's platform choices (apps/dashboard/lib/entry.js). */
const CHOICES = ["Webflow", "Squarespace", "WordPress"]
/** What the platform check can find that is a site builder but not one of the choices. */
const BUILDERS = ["Shopify", "Wix", "Framer", "Duda", "Builder.io", "Next.js"]

export interface FoundPlatform {
  /** The dashboard's choice for it. */
  choice: string
  /** Its real name, such as Wix, for messages. */
  name: string
}

/** Null when the scan could not tell. */
export function foundPlatform(names: string[] | undefined): FoundPlatform | null {
  const choice = CHOICES.find((c) => names?.includes(c))
  if (choice) return { choice, name: choice }
  const other = BUILDERS.find((b) => names?.includes(b))
  return other ? { choice: "Other", name: other } : null
}

export const switchNote = (before: string, now: string) => `Previously ${before}, now ${now}`
