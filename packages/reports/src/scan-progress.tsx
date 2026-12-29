"use client"

import { Loader2, Square } from "lucide-react"
import { Button } from "@overseer/ui/button"
import { Card, CardContent } from "@overseer/ui/card"
import { Progress } from "@overseer/ui/progress"

/**
 * Shared progress bar for scans (moved from Seekr). Each app passes its own step label.
 * Leave out total for a step that has no count (it then shows an empty bar).
 */
export function ScanProgress({
  label,
  done = 0,
  total,
  current,
  onStop,
}: {
  label: string
  done?: number
  total?: number
  current?: string
  onStop?: () => void
}) {
  const pct = total ? Math.round((done / total) * 100) : 0
  return (
    <Card className="min-w-0">
      <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Loader2 className="size-4 shrink-0 animate-spin" aria-hidden />
            <div className="min-w-0" role="status" aria-live="polite">
              <p className="font-medium">
                {label}
                {total !== undefined && (
                  <span className="text-muted-foreground">
                    {" "}
                    {done} of {total}
                  </span>
                )}
              </p>
              {current && <p className="truncate text-sm text-muted-foreground">{current}</p>}
            </div>
          </div>
          {onStop && (
            <Button variant="outline" size="sm" className="shrink-0" onClick={onStop}>
              <Square />
              Stop
            </Button>
          )}
        </div>
        <Progress value={pct} aria-label={label} />
      </CardContent>
    </Card>
  )
}
