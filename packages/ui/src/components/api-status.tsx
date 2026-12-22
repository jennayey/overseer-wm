"use client"

import { useEffect, useState } from "react"
import { cn } from "../lib/utils"

type KeyStatus = { key: string; set: boolean }

const NAMES: Record<string, string> = { psi_api_key: "PageSpeed", gemini_api_key: "Gemini" }
const CHANGED = "overseer:api-keys-changed"

/** Call after saving or removing a key so the top bar updates right away. */
export function announceApiKeysChanged() {
  window.dispatchEvent(new Event(CHANGED))
}

/**
 * Shows whether each global API key is set: a filled, pulsing dot when it is, a hollow one when not.
 * It asks the home app, which answers for every app on the shared domain, and checks again when a
 * key changes or the tab regains focus. If there is no answer it shows nothing instead of guessing.
 */
export function ApiStatus() {
  const [keys, setKeys] = useState<KeyStatus[]>([])

  useEffect(() => {
    let latest = 0
    async function load() {
      const request = ++latest
      let next: KeyStatus[] = []
      try {
        const res = await fetch("/api/settings", { cache: "no-store" })
        if (res.ok) next = (await res.json()).keys ?? []
      } catch {
        // Not reachable: show nothing.
      }
      if (request === latest) setKeys(next)
    }
    load()
    window.addEventListener("focus", load)
    window.addEventListener(CHANGED, load)
    return () => {
      latest = -1
      window.removeEventListener("focus", load)
      window.removeEventListener(CHANGED, load)
    }
  }, [])

  if (!keys.length) return null
  return (
    <a
      href="/settings"
      aria-label={`API keys: ${keys.map((k) => `${NAMES[k.key] ?? k.key} ${k.set ? "set" : "not set"}`).join(", ")}`}
      className="hidden items-center gap-4 text-sm text-muted-foreground transition-colors hover:text-foreground min-[1120px]:flex"
    >
      {keys.map((k) => (
        <span key={k.key} title={k.set ? "API key is set" : "API key is not set"} className="flex items-center gap-2">
          <span className="relative flex size-2">
            {k.set ? (
              <span className="absolute inset-0 animate-ping rounded-full bg-foreground/40 motion-reduce:hidden" />
            ) : null}
            <span className={cn("relative size-2 rounded-full border border-current", k.set && "border-foreground bg-foreground")} />
          </span>
          {NAMES[k.key] ?? k.key}
        </span>
      ))}
    </a>
  )
}
