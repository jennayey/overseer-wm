"use client"

import { Loader2, Square } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import type { ScanProgress as Progressish } from "@/lib/use-scan"

const PHASE_LABEL = {
  pages: "Scanning pages",
  links: "Checking links",
  report: "Building report",
}

export function ScanProgress({ progress, onStop }: { progress: Progressish; onStop: () => void }) {
  const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0
  return (
    <Card>
      <CardContent className="grid gap-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Loader2 className="size-4 shrink-0 animate-spin" />
            <div className="min-w-0">
              <p className="font-medium">
                {PHASE_LABEL[progress.phase]}
                {progress.phase !== "report" && (
                  <span className="text-muted-foreground">
                    {" "}
                    {progress.done} of {progress.total}
                  </span>
                )}
              </p>
              {progress.current && (
                <p className="truncate text-sm text-muted-foreground">{progress.current}</p>
              )}
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={onStop}>
            <Square />
            Stop
          </Button>
        </div>
        <Progress value={pct} />
      </CardContent>
    </Card>
  )
}
