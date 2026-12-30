import type { CSpellSettings } from "cspell-lib"
import { dictionariesFor, type SpellLists } from "@overseer/seekr-kit/spell-settings.ts"

type SpellDictionary = Awaited<ReturnType<typeof import("cspell-lib")["getDictionary"]>>

let baseSettings: Promise<CSpellSettings> | null = null
const dictCache = new Map<string, Promise<SpellDictionary>>()

async function getBase() {
  if (!baseSettings) {
    baseSettings = import("cspell-lib").then((c) => c.getDefaultSettings(true))
  }
  return baseSettings
}

const CASELESS_DICTIONARIES = new Set(["en-gb", "fonts"])

function cachedDictionary(
  c: typeof import("cspell-lib"),
  base: CSpellSettings,
  dictionaries: string[],
): Promise<SpellDictionary> {
  const key = dictionaries.join(",")
  let d = dictCache.get(key)
  if (!d) {
    d = c.getDictionary(c.mergeSettings(base, { language: "en", dictionaries }))
    dictCache.set(key, d)
  }
  return d
}

export interface Typo {
  word: string
  count: number
  suggestions: string[]
  context: string
  /** "spelling" for unknown words, "case" for odd capitalization such as "tHe". */
  kind: "spelling" | "case"
}

/** Mixed case inside a word, such as tHe, iPhone, LinkedIn or HEllo. */
export function isMixedCase(word: string): boolean {
  // Surnames such as McDonald and MacArthur are written this way on purpose.
  if (/^Ma?c[A-Z][a-z]+$/.test(word)) return false
  return /[a-z][A-Z]/.test(word) || /^[A-Z]{2,}[a-z]/.test(word)
}

/** Words that look like code, handles or file names rather than prose. */
export function looksLikeNonProse(word: string): boolean {
  if (/\d/.test(word)) return true
  // Acronyms such as UX, CTA, FAQs.
  if (word.length > 1 && /^[A-Z]+s?$/.test(word)) return true
  // Symbols inside a word mean a handle, file name or code, such as @jennayey or logo.png.
  if (/[_./\\@#]/.test(word)) return true
  // Very long words are usually handles or joined names, not typos.
  return word.length > 20
}

function contextAt(text: string, offset: number, length: number) {
  const start = Math.max(0, offset - 40)
  return text
    .slice(start, offset + length + 40)
    .replace(/\s+/g, " ")
    .trim()
}

/** Finds likely misspellings and odd capitalization in English text. Words in ignoreWords are skipped. */
export async function findTypos(text: string, ignoreWords: string[], lists: SpellLists): Promise<Typo[]> {
  const c = await import("cspell-lib")
  const base = await getBase()
  const dictionaries = dictionariesFor(lists)
  const settings = c.mergeSettings(base, {
    language: "en",
    minWordLength: 3,
    words: ignoreWords,
    dictionaries,
    ignoreRegExpList: ["Urls", "Email", "HexValues", "UUID", "Base64"],
  })
  const ignored = new Set(ignoreWords.map((w) => w.toLowerCase()))
  const byWord = new Map<string, Typo>()

  // 1. Unknown words.
  const doc = { uri: "file:///page.txt", text, languageId: "plaintext" }
  const result = await c.spellCheckDocument(doc, { generateSuggestions: true, numSuggestions: 3 }, settings)
  for (const issue of result.issues) {
    const word = issue.text
    // Mixed-case words are handled by the capitalization check below.
    if (looksLikeNonProse(word) || isMixedCase(word)) continue
    const key = word.toLowerCase()
    const existing = byWord.get(key)
    if (existing) {
      existing.count++
      continue
    }
    // Real typos almost always have a close suggestion; words without one are usually names.
    if (!issue.suggestions?.length) continue
    byWord.set(key, {
      word,
      count: 1,
      suggestions: issue.suggestions.slice(0, 3),
      context: contextAt(text, issue.offset, word.length),
      kind: "spelling",
    })
  }

  // 2. Odd capitalization. The check above ignores case, so "tHe" passes as "the".
  // Flag a mixed-case word when it is a known word but not written the way any dictionary spells it.
  // Brand spellings such as iPhone or LinkedIn pass because they match exactly or are unknown.
  const dict = await cachedDictionary(c, base, dictionaries)
  // Some word lists (UK spelling, fonts) are stored without case, so they can't confirm exact casing.
  const exact = await cachedDictionary(
    c,
    base,
    dictionaries.filter((d) => !CASELESS_DICTIONARIES.has(d)),
  )
  for (const m of text.matchAll(/[A-Za-z]+/g)) {
    const word = m[0]
    if (word.length < 2 || !isMixedCase(word) || looksLikeNonProse(word)) continue
    if (ignored.has(word.toLowerCase())) continue
    const key = `case:${word}`
    const existing = byWord.get(key)
    if (existing) {
      existing.count++
      continue
    }
    if (exact.has(word, { ignoreCase: false }) || !dict.has(word, { ignoreCase: true })) continue
    const lower = word.toLowerCase()
    const suggestion = /^[a-z]/.test(word) ? lower : lower[0].toUpperCase() + lower.slice(1)
    byWord.set(key, {
      word,
      count: 1,
      suggestions: [suggestion],
      context: contextAt(text, m.index ?? 0, word.length),
      kind: "case",
    })
  }
  return Array.from(byWord.values())
}
