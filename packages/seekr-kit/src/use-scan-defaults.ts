"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "@overseer/ui/sonner"
import { apiUrl } from "./base-path.ts"
import { normalizeDefaults, type ScanDefaults } from "./checklist.ts"

const LOCAL_KEY = "seekr-scan-defaults"

function readLocal(): ScanDefaults {
  try {
    return normalizeDefaults(JSON.parse(localStorage.getItem(LOCAL_KEY) || "null"))
  } catch {
    return normalizeDefaults(null)
  }
}

// The same id replaces the last toast, so quick clicks don't pile up.
const saved = () => toast.success("Scan defaults saved", { id: "seekr-scan-defaults" })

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
      const found = r?.ok ? normalizeDefaults(await r.json()) : null
      if (!live) return
      setDefaults(found ?? readLocal())
      setShared(!!found)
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
        saved()
        return
      }
      saves.current = saves.current.then(async () => {
        const r = await fetch(apiUrl("/api/checklist"), {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(next),
        }).catch(() => null)
        if (r?.ok) saved()
        else {
          toast.dismiss("seekr-scan-defaults")
          setError("Couldn't save. Try again.")
        }
      })
    },
    [defaults, shared],
  )

  return { defaults, save, shared, loading: shared === null, error }
}
