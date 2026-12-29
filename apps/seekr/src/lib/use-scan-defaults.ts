"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { apiUrl } from "@/lib/base-path"
import { normalizeDefaults, type ScanDefaults } from "@/lib/checklist"

const LOCAL_KEY = "seekr-scan-defaults"

function readLocal(): ScanDefaults {
  try {
    return normalizeDefaults(JSON.parse(localStorage.getItem(LOCAL_KEY) || "null"))
  } catch {
    return normalizeDefaults(null)
  }
}

/** The team's scan defaults. Without a database they fall back to this browser. */
export function useScanDefaults() {
  const [defaults, setDefaults] = useState<ScanDefaults>(() => normalizeDefaults(null))
  const [shared, setShared] = useState<boolean | null>(null)
  const [error, setError] = useState("")
  // One save at a time, so quick clicks can't land in the wrong order.
  const saves = useRef<Promise<void>>(Promise.resolve())

  useEffect(() => {
    let live = true
    const load = async () => {
      const r = await fetch(apiUrl("/api/checklist")).catch(() => null)
      const saved = r?.ok ? normalizeDefaults(await r.json()) : null
      if (!live) return
      setDefaults(saved ?? readLocal())
      setShared(!!saved)
    }
    void load()
    return () => {
      live = false
    }
  }, [])

  const save = useCallback(
    (patch: Partial<ScanDefaults>) => {
      const next = { ...defaults, ...patch }
      setDefaults(next)
      setError("")
      if (!shared) {
        localStorage.setItem(LOCAL_KEY, JSON.stringify(next))
        return
      }
      saves.current = saves.current.then(async () => {
        const r = await fetch(apiUrl("/api/checklist"), {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(next),
        }).catch(() => null)
        if (!r?.ok) setError("Couldn't save. Try again.")
      })
    },
    [defaults, shared],
  )

  return { defaults, save, shared, loading: shared === null, error }
}
