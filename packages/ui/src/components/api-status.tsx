"use client"

import { useEffect, useState } from "react"
import { cn } from "../lib/utils"
import { Badge } from "./badge"
import { Tooltip } from "./tooltip"

type KeyStatus = { key: string; set: boolean }

const NAMES: Record<string, string> = { psi_api_key: "PageSpeed", gemini_api_key: "Gemini" }
const CHANGED = "overseer:api-keys-changed"

/** Call after saving or removing a key so the top bar updates right away. */
export function announceApiKeysChanged() {
  window.dispatchEvent(new Event(CHANGED))
}

/**
 * One badge per global API key: green when a key is set, gray when not. It does not test the key.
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
    <div className="hidden items-center gap-2 min-[1120px]:flex">
      {keys.map((k) => {
        const name = NAMES[k.key] ?? k.key
        const text = `${name} API key ${k.set ? "connected" : "not connected"}`
        return (
          <Tooltip key={k.key} text={text}>
            <Badge
              asChild
              variant="outline"
              className={cn(
                "gap-1.5",
                k.set
                  ? "border-green-200 bg-green-50 text-green-800 [a&]:hover:bg-green-100 [a&]:hover:text-green-800"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {/* A plain link: other apps live in their own zone. /settings opens on the API tab. */}
              <a href="/settings" aria-label={text}>
                <span className="relative flex size-2">
                  {k.set ? (
                    <span className="absolute inset-0 animate-ping rounded-full bg-green-500/60 motion-reduce:hidden" />
                  ) : null}
                  <span className={cn("relative size-2 rounded-full", k.set ? "bg-green-600" : "bg-zinc-400")} />
                </span>
                {name}
              </a>
            </Badge>
          </Tooltip>
        )
      })}
    </div>
  )
}
