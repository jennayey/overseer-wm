import { useMemo, useSyncExternalStore } from "react"
import { apiUrl } from "./base-path.ts"
import { DEFAULT_SPELL_LISTS, normalizeSpellLists, type SpellLists } from "./spell-settings.ts"

/**
 * Team word list and spell check switches.
 * They are shared through the database when one is connected, with this browser's
 * localStorage as a cache (and as the only store when there is no database).
 */
const KEY = "seekr:ignore-words"
const LISTS_KEY = "seekr:spell-lists"
const SHARED_KEY = "seekr:team-shared"
const EVENT = "seekr:ignore-words-changed"

function readJson(key: string, fallback: string) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? fallback)
  } catch {
    return JSON.parse(fallback)
  }
}

function cleanWords(words: unknown[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const w of words) {
    if (typeof w !== "string") continue
    const t = w.trim()
    if (!t || seen.has(t.toLowerCase())) continue
    seen.add(t.toLowerCase())
    out.push(t)
  }
  return out.slice(0, 500)
}

function writeCache(words: string[], lists?: SpellLists, shared?: boolean) {
  try {
    localStorage.setItem(KEY, JSON.stringify(words))
    if (lists) localStorage.setItem(LISTS_KEY, JSON.stringify(lists))
    if (shared !== undefined) localStorage.setItem(SHARED_KEY, shared ? "1" : "0")
    window.dispatchEvent(new Event(EVENT))
  } catch {}
}

export function loadIgnoreWords(): string[] {
  const list = readJson(KEY, "[]")
  return Array.isArray(list) ? cleanWords(list) : []
}

export function loadSpellLists(): SpellLists {
  return normalizeSpellLists(readJson(LISTS_KEY, "null"))
}

interface TeamResponse {
  configured?: boolean
  words?: string[]
  spellLists?: SpellLists
}

/** Sends a change to the shared list; falls back to this browser when there is no database. False when it was not saved. */
async function pushToServer(update: Record<string, unknown>): Promise<boolean> {
  try {
    const res = await fetch(apiUrl("/api/team"), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(update),
    })
    const data: TeamResponse = await res.json()
    if (res.ok && data.configured && data.words && data.spellLists) {
      writeCache(data.words, data.spellLists, true)
      return true
    }
    if (data.configured === false) {
      writeCache(loadIgnoreWords(), undefined, false)
      return true
    }
  } catch {
    // Offline: the change stays in this browser.
  }
  return false
}

let synced: Promise<void> | null = null

/** Loads the shared list once per page load. Words saved only in this browser are added to it. */
export function syncTeamSettings(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve()
  if (!synced) {
    synced = (async () => {
      try {
        const res = await fetch(apiUrl("/api/team"))
        const data: TeamResponse = await res.json()
        if (!res.ok || !data.configured || !data.words || !data.spellLists) {
          writeCache(loadIgnoreWords(), undefined, false)
          return
        }
        const wasShared = localStorage.getItem(SHARED_KEY) === "1"
        const known = new Set(data.words.map((w) => w.toLowerCase()))
        const localOnly = wasShared ? [] : loadIgnoreWords().filter((w) => !known.has(w.toLowerCase()))
        writeCache(data.words, data.spellLists, true)
        if (localOnly.length) await pushToServer({ addWords: localOnly })
      } catch {
        synced = null
      }
    })()
  }
  return synced
}

export function saveIgnoreWords(words: string[]) {
  const clean = cleanWords(words)
  writeCache(clean)
  return pushToServer(clean.length ? { clearWords: true, addWords: clean } : { clearWords: true })
}

export function addIgnoreWords(words: string[]) {
  const clean = cleanWords([...loadIgnoreWords(), ...words])
  writeCache(clean)
  return pushToServer({ addWords: words })
}

export function removeIgnoreWord(word: string) {
  const clean = loadIgnoreWords().filter((w) => w.toLowerCase() !== word.toLowerCase())
  writeCache(clean)
  return pushToServer({ removeWord: word })
}

export function saveSpellLists(lists: SpellLists) {
  writeCache(loadIgnoreWords(), lists)
  return pushToServer({ spellLists: lists })
}

export function parseIgnoreWords(text: string) {
  return text
    .split(/[,\n]/)
    .map((w) => w.trim())
    .filter(Boolean)
}

function subscribe(callback: () => void) {
  void syncTeamSettings()
  window.addEventListener("storage", callback)
  window.addEventListener(EVENT, callback)
  return () => {
    window.removeEventListener("storage", callback)
    window.removeEventListener(EVENT, callback)
  }
}

/** The team word list, kept in sync across components, tabs and teammates. */
export function useIgnoreWords(): string[] {
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(KEY) ?? "[]", () => "[]")
  return useMemo(() => {
    try {
      const list = JSON.parse(raw)
      return Array.isArray(list) ? cleanWords(list) : []
    } catch {
      return []
    }
  }, [raw])
}

export function useSpellLists(): SpellLists {
  const raw = useSyncExternalStore(subscribe, () => localStorage.getItem(LISTS_KEY) ?? "null", () => "null")
  return useMemo(() => {
    try {
      return normalizeSpellLists(JSON.parse(raw))
    } catch {
      return { ...DEFAULT_SPELL_LISTS }
    }
  }, [raw])
}

/** true when the list is shared with the team through the database. */
export function useTeamShared(): boolean {
  return useSyncExternalStore(subscribe, () => localStorage.getItem(SHARED_KEY) === "1", () => false)
}
