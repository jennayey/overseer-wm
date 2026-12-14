import { useMemo, useSyncExternalStore } from "react"

const KEY = "seekr:ignore-words"
const EVENT = "seekr:ignore-words-changed"

/** The team's spell check ignore list, kept in this browser until shared storage lands. */
export function loadIgnoreWords(): string[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "[]")
    return Array.isArray(list) ? list.filter((w) => typeof w === "string") : []
  } catch {
    return []
  }
}

export function saveIgnoreWords(words: string[]) {
  const seen = new Set<string>()
  const clean: string[] = []
  for (const w of words.map((w) => w.trim()).filter(Boolean)) {
    const k = w.toLowerCase()
    if (seen.has(k)) continue
    seen.add(k)
    clean.push(w)
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(clean.slice(0, 500)))
    window.dispatchEvent(new Event(EVENT))
  } catch {}
  return clean
}

export function addIgnoreWords(words: string[]) {
  return saveIgnoreWords([...loadIgnoreWords(), ...words])
}

export function parseIgnoreWords(text: string) {
  return text
    .split(/[,\n]/)
    .map((w) => w.trim())
    .filter(Boolean)
}

function subscribe(callback: () => void) {
  window.addEventListener("storage", callback)
  window.addEventListener(EVENT, callback)
  return () => {
    window.removeEventListener("storage", callback)
    window.removeEventListener(EVENT, callback)
  }
}

/** The saved ignore list, kept in sync across components and tabs. */
export function useIgnoreWords(): string[] {
  const raw = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(KEY) ?? "[]",
    () => "[]",
  )
  return useMemo(() => {
    try {
      const list = JSON.parse(raw)
      return Array.isArray(list) ? list.filter((w) => typeof w === "string") : []
    } catch {
      return []
    }
  }, [raw])
}
