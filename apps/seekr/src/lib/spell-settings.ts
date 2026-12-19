/** Which built-in word lists the spell check uses. All on by default. */
export interface SpellLists {
  ukSpelling: boolean
  techTerms: boolean
  companies: boolean
  fonts: boolean
}

export const DEFAULT_SPELL_LISTS: SpellLists = {
  ukSpelling: true,
  techTerms: true,
  companies: true,
  fonts: true,
}

export const SPELL_LIST_LABELS: { id: keyof SpellLists; label: string; hint: string }[] = [
  { id: "ukSpelling", label: "UK spelling", hint: "colour, favourite, organise" },
  { id: "techTerms", label: "Tech and software terms", hint: "Figma, Vercel, JavaScript" },
  { id: "companies", label: "Company names", hint: "Shopify, LinkedIn, Spotify" },
  { id: "fonts", label: "Font names", hint: "Helvetica, Montserrat" },
]

export function normalizeSpellLists(value: unknown): SpellLists {
  const v = (value && typeof value === "object" ? value : {}) as Partial<Record<keyof SpellLists, unknown>>
  const out = { ...DEFAULT_SPELL_LISTS }
  for (const k of Object.keys(out) as (keyof SpellLists)[]) {
    if (typeof v[k] === "boolean") out[k] = v[k] as boolean
  }
  return out
}

/** Maps the switches to bundled cspell dictionary names. */
export function dictionariesFor(lists: SpellLists): string[] {
  const d: string[] = []
  if (lists.ukSpelling) d.push("en-gb")
  if (lists.techTerms)
    d.push(
      "softwareTerms",
      "software-tools",
      "web-services",
      "computing-acronyms",
      "coding-compound-terms",
      "fullstack",
      "filetypes",
      "google",
      "aws",
      "npm",
    )
  if (lists.companies) d.push("companies")
  if (lists.fonts) d.push("fonts")
  return d
}
