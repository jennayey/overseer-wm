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

/** Finds likely misspellings in English text. Words in ignoreWords are skipped. */
export async function findTypos(text: string, ignoreWords: string[]): Promise<Typo[]> {
  const c = await import("cspell-lib")
  const base = await getBase()
  const settings = c.mergeSettings(base, {
    language: "en",
    minWordLength: 3,
    words: ignoreWords,
    ignoreRegExpList: ["Urls", "Email", "HexValues"],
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
    // Skip acronyms and words with digits, which are rarely typos.
    if (/\d/.test(word) || (word.length > 1 && word === word.toUpperCase())) continue
    // Very long words are usually handles or joined names, not typos.
    if (word.length > 15) continue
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
