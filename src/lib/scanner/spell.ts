import type { CSpellSettings } from "cspell-lib"

let baseSettings: Promise<CSpellSettings> | null = null

async function getBase() {
  if (!baseSettings) {
    baseSettings = import("cspell-lib").then((c) => c.getDefaultSettings(true))
  }
  return baseSettings
}

export interface Typo {
  word: string
  count: number
  suggestions: string[]
  context: string
}

/** Bundled cspell dictionaries that cover names of companies, products and tech terms. */
const EXTRA_DICTIONARIES = [
  "en-gb",
  "companies",
  "softwareTerms",
  "software-tools",
  "web-services",
  "computing-acronyms",
  "coding-compound-terms",
  "fullstack",
  "fonts",
  "filetypes",
  "google",
  "aws",
  "npm",
]

/** Words that look like code, handles or file names rather than prose. */
export function looksLikeNonProse(word: string): boolean {
  if (/\d/.test(word)) return true
  // Acronyms such as UX, CTA, FAQs.
  if (word.length > 1 && /^[A-Z]+s?$/.test(word)) return true
  // camelCase or PascalCase with an inner capital, such as iPhone, YouTube, useState.
  if (/[a-z][A-Z]/.test(word)) return true
  if (/[_./\\@#]/.test(word)) return true
  // Very long words are usually handles or joined names, not typos.
  return word.length > 15
}

/** Finds likely misspellings in English text. Words in ignoreWords are skipped. */
export async function findTypos(text: string, ignoreWords: string[]): Promise<Typo[]> {
  const c = await import("cspell-lib")
  const base = await getBase()
  const settings = c.mergeSettings(base, {
    language: "en",
    minWordLength: 3,
    words: ignoreWords,
    // Extra word lists so brand names, tools and tech terms are not flagged as typos.
    dictionaries: EXTRA_DICTIONARIES,
    ignoreRegExpList: ["Urls", "Email", "HexValues", "UUID", "Base64"],
  })
  const doc = { uri: "file:///page.txt", text, languageId: "plaintext" }
  const result = await c.spellCheckDocument(
    doc,
    { generateSuggestions: true, numSuggestions: 3 },
    settings,
  )
  const byWord = new Map<string, Typo>()
  for (const issue of result.issues) {
    const word = issue.text
    if (looksLikeNonProse(word)) continue
    const key = word.toLowerCase()
    const existing = byWord.get(key)
    if (existing) {
      existing.count++
      continue
    }
    const start = Math.max(0, issue.offset - 40)
    const context = text
      .slice(start, issue.offset + word.length + 40)
      .replace(/\s+/g, " ")
      .trim()
    // Real typos almost always have a close suggestion; words without one are usually names.
    if (!issue.suggestions?.length) continue
    byWord.set(key, {
      word,
      count: 1,
      suggestions: (issue.suggestions ?? []).slice(0, 3),
      context,
    })
  }
  return Array.from(byWord.values())
}
