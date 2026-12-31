"use client"

import { CircleCheck, EyeOff, Loader2, RotateCcw, ScanSearch, Square, TriangleAlert } from "lucide-react"
import { Badge } from "@overseer/ui/badge"
import { Button } from "@overseer/ui/button"
import { Card, CardContent } from "@overseer/ui/card"
import { Checkbox } from "@overseer/ui/checkbox"
import { Input } from "@overseer/ui/input"
import { Label } from "@overseer/ui/label"
import { Progress } from "@overseer/ui/progress"
import { BarActions } from "@overseer/ui/suite-header"
import { TOOL_NAMES } from "@overseer/ui/tool-names"
import { type Tracker, type TrackerState, useMyName } from "@/lib/fix-tracker"
import type { ReportIssue } from "@/lib/types"
import { cn } from "@overseer/ui/utils"

export const STATE_LABEL: Record<TrackerState, string> = {
  open: "Open",
  marked_fixed: "Marked fixed",
  verified: "Verified",
  still_broken: "Still broken",
  ignored: "Ignored",
}

/** Progress, your name, and the Verify fixes button. */
export function FixTrackerBar({ tracker }: { tracker: Tracker }) {
  const [name, setName] = useMyName()
  const { counts, verifying, lastVerify, pagesToVerify } = tracker
  const pct = counts.total ? Math.round((counts.fixed / counts.total) * 100) : 0
  const vPct = verifying?.total ? Math.round((verifying.done / verifying.total) * 100) : 0

  return (
    <Card className="py-3">
      <CardContent className="grid gap-3 px-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="grid min-w-56 flex-1 gap-2">
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span className="font-medium">
                {counts.fixed} of {counts.total} fixed, {counts.verified} verified
              </span>
              <span className="text-muted-foreground tabular-nums">{pct}%</span>
            </div>
            <Progress value={pct} aria-label="Issues fixed" />
            <p className="text-xs text-muted-foreground">
              {counts.stillBroken > 0 && `${counts.stillBroken} still broken. `}
              {counts.ignored > 0 && `${counts.ignored} ignored and not counted. `}
              Tick an issue when you&apos;ve fixed it, then click Verify fixes to rescan.
            </p>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="my-name" className="text-xs font-normal text-muted-foreground">
              Your name (optional)
            </Label>
            <Input
              id="my-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Shown when you tick an issue"
              className="h-8 w-56"
            />
          </div>
          <BarActions>
          {verifying ? (
            <Button size="sm" variant="outline" onClick={tracker.stopVerify}>
              <Square />
              Stop
            </Button>
          ) : (
            <Button size="sm" variant="outline" onClick={tracker.verify} disabled={!pagesToVerify.length}>
              <ScanSearch />
              Verify fixes
              {pagesToVerify.length > 0 && (
                <span className="opacity-70">
                  ({pagesToVerify.length} {pagesToVerify.length === 1 ? "page" : "pages"})
                </span>
              )}
            </Button>
          )}
          </BarActions>
        </div>

        {verifying && (
          <div className="grid gap-2 text-sm">
            <span className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="size-4 animate-spin" />
              Rescanning {verifying.phase === "links" ? "links" : "pages"}… {verifying.done} of {verifying.total}
            </span>
            <Progress value={vPct} />
          </div>
        )}
        {lastVerify && !verifying && (
          <p className="text-sm">
            Rescanned {lastVerify.pages} {lastVerify.pages === 1 ? "page" : "pages"}:{" "}
            <span className="font-medium">{lastVerify.verified} verified</span>
            {lastVerify.stillBroken > 0 && (
              <>
                , <span className="font-medium">{lastVerify.stillBroken} still broken</span>
              </>
            )}
            .
          </p>
        )}
        {tracker.error && <p className="text-sm text-destructive">{tracker.error}</p>}
      </CardContent>
    </Card>
  )
}

/** Checkbox, status and ignore control for one issue. */
export function IssueTracker({ issue, tracker }: { issue: ReportIssue; tracker: Tracker }) {
  const state = tracker.stateOf(issue)
  const status = tracker.statusOf(issue)
  const fixed = state === "marked_fixed" || state === "verified"
  const when = status ? new Date(status.updatedAt).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : ""

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t pt-2">
      {state !== "ignored" && (
        <label className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={fixed}
            onCheckedChange={(v) => tracker.set(issue, v === true ? "marked_fixed" : "open")}
          />
          Fixed
        </label>
      )}
      <StateBadge state={state} />
      {status && state !== "open" && (
        <span className="text-xs text-muted-foreground">
          {state === "marked_fixed" || state === "ignored"
            ? `${status.byName ? `by ${status.byName === "a dashboard task" ? `a task in ${TOOL_NAMES.dashboard}` : status.byName}, ` : ""}${when}`
            : when}
        </span>
      )}
      <span className="flex-1" />
      {state === "ignored" ? (
        <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => tracker.set(issue, "open")}>
          <RotateCcw />
          Reopen
        </Button>
      ) : (
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-xs text-muted-foreground"
          onClick={() => tracker.set(issue, "ignored")}
          title="Hide this issue as a false alarm or won't fix"
        >
          <EyeOff />
          Ignore / won&apos;t fix
        </Button>
      )}
    </div>
  )
}

export function StateBadge({ state, className }: { state: TrackerState; className?: string }) {
  if (state === "open") return null
  const icon =
    state === "verified" ? <CircleCheck /> : state === "still_broken" ? <TriangleAlert /> : null
  return (
    <Badge
      variant={state === "verified" ? "default" : state === "still_broken" ? "outline" : "secondary"}
      className={cn("gap-1 font-normal", state === "still_broken" && "border-foreground font-medium", className)}
    >
      {icon}
      {STATE_LABEL[state]}
    </Badge>
  )
}
