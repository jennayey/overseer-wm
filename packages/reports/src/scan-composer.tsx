"use client"

import type { ReactNode } from "react"
import { Info } from "lucide-react"
import { Button } from "@overseer/ui/button"
import { Textarea } from "@overseer/ui/textarea"

/** The new scan screen: a heading, the website box, and the buttons under it. */
export function ScanComposer({
  title,
  text,
  onText,
  custom,
  onReset,
  onSettings,
  controls,
  status,
  busy,
  canStart,
  onStart,
}: {
  title: string
  text: string
  onText: (text: string) => void
  /** True when this scan differs from the defaults. */
  custom: boolean
  onReset: () => void
  onSettings: () => void
  /** More buttons next to Custom scan. */
  controls?: ReactNode
  /** What will be scanned, or what is wrong, under the buttons. */
  status?: ReactNode
  busy?: boolean
  canStart: boolean
  onStart: () => void
}) {
  return (
    <form
      className="mx-auto grid w-full max-w-[820px] gap-4 pt-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (canStart && !busy) onStart()
      }}
    >
      <h1 className="mb-8 text-center text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
      {custom && (
        <div role="status" className="flex min-h-10 items-center gap-2 rounded-lg bg-secondary px-2.5 py-2 text-sm font-medium">
          <Info aria-hidden className="size-4 shrink-0" />
          You&rsquo;re running a custom scan.
          <Button type="button" variant="outline" size="xs" className="ml-auto shadow-none" onClick={onReset}>
            Reset to Default
          </Button>
        </div>
      )}
      <Textarea
        aria-label="Websites, one per line"
        placeholder="https://example.com"
        value={text}
        onChange={(e) => onText(e.target.value)}
        disabled={busy}
        autoFocus
        className="field-sizing-content max-h-80 shadow-none"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" size="sm" onClick={onSettings}>
          {custom ? "*Custom scan" : "Custom scan"}
        </Button>
        {controls}
        <div className="ml-auto flex gap-2">
          <Button type="button" variant="outline" size="sm" className="shadow-none" disabled={busy || !text} onClick={() => onText("")}>
            Clear List
          </Button>
          <Button type="submit" size="sm" disabled={busy || !canStart}>
            Start Scan
          </Button>
        </div>
      </div>
      {status && (
        <div role="status" className="text-sm text-muted-foreground">
          {status}
        </div>
      )}
    </form>
  )
}
