"use client"

import type { ReactNode } from "react"
import { Button } from "@overseer/ui/button"

/** Bar shown above a table while rows are selected. Each app passes its own actions. */
export function BulkBar({ count, onClear, children }: { count: number; onClear: () => void; children: ReactNode }) {
  if (count === 0) return null
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/50 px-3 py-2 text-sm">
      <span className="font-medium">{count} selected</span>
      <Button type="button" variant="ghost" size="sm" className="h-7" onClick={onClear}>
        Clear
      </Button>
      <span className="flex-1" />
      {children}
    </div>
  )
}
