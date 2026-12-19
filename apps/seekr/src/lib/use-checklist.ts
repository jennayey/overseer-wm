"use client"

import { useCallback, useEffect, useState } from "react"
import { apiUrl } from "@/lib/base-path"
import { normalizeDisabled } from "@/lib/checklist"

const LOCAL_KEY = "seekr-checklist-disabled"

/**
 * The team checklist. Saved for the whole team in the database; without a database
 * it falls back to this browser.
 */
export function useChecklist() {
  const [disabled, setDisabled] = useState<string[]>([])
  const [shared, setShared] = useState<boolean | null>(null)
  const [error, setError] = useState("")

  useEffect(() => {
    let live = true
    fetch(apiUrl("/api/checklist"))
      .then(async (r) => {
        if (!live) return
        if (r.ok) {
          setDisabled(normalizeDisabled(((await r.json()) as { disabled?: unknown }).disabled))
          setShared(true)
        } else {
          setDisabled(normalizeDisabled(JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]")))
          setShared(false)
        }
      })
      .catch(() => live && setShared(false))
    return () => {
      live = false
    }
  }, [])

  const save = useCallback(
    async (next: string[]) => {
      setDisabled(next)
      setError("")
      if (!shared) {
        localStorage.setItem(LOCAL_KEY, JSON.stringify(next))
        return
      }
      const r = await fetch(apiUrl("/api/checklist"), {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ disabled: next }),
      }).catch(() => null)
      if (!r?.ok) setError("Couldn't save the checklist. Try again.")
    },
    [shared],
  )

  return { disabled, save, shared, loading: shared === null, error }
}
