"use client"

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import { CircleAlert, CircleCheck, Loader2, X } from "lucide-react"
import { downloadBlob } from "@overseer/reports/export"
import { Button } from "@overseer/ui/button"
import { Card, CardContent } from "@overseer/ui/card"
import { Progress } from "@overseer/ui/progress"

/**
 * Downloads that take a while show their progress in the bottom right corner. The provider sits in the
 * layout, so they carry on while people move between Supertool's screens.
 */
export interface DownloadStep {
  text: string
  /** Left out when the progress can't be measured: only the loader shows. */
  done?: number
  total?: number
}
export interface DownloadJob {
  /** The same download can't run twice at once. */
  key: string
  title: string
  step: string
  work: (o: { signal: AbortSignal; onStep: (s: DownloadStep) => void }) => Promise<{ blob: Blob; name: string; note?: string }>
}
interface Item {
  key: string
  title: string
  state: "working" | "done" | "failed"
  step: DownloadStep
}

const Context = createContext<{ start: (job: DownloadJob) => void; active: Set<string>; cards: ReactNode }>({ start: () => {}, active: new Set(), cards: null })
export const useDownloads = () => useContext(Context)

export function DownloadProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([])
  const running = useRef(new Map<string, AbortController>())
  const update = useCallback((key: string, change: Partial<Item>) => setItems((all) => all.map((i) => (i.key === key ? { ...i, ...change } : i))), [])
  const remove = useCallback((key: string) => setItems((all) => all.filter((i) => i.key !== key)), [])

  const start = useCallback(
    async ({ key, title, step, work }: DownloadJob) => {
      if (running.current.has(key)) return
      const ctrl = new AbortController()
      running.current.set(key, ctrl)
      // Finished downloads stay until someone closes them. Only the same download is replaced.
      setItems((all) => [...all.filter((i) => i.key !== key), { key, title, state: "working", step: { text: step } }])
      try {
        const { blob, name, note } = await work({ signal: ctrl.signal, onStep: (s) => update(key, { step: s }) })
        ctrl.signal.throwIfAborted()
        downloadBlob(blob, name)
        update(key, { state: "done", step: { text: note ? `${name}. ${note}` : name } })
      } catch (err) {
        if (ctrl.signal.aborted) remove(key)
        else update(key, { state: "failed", step: { text: err instanceof Error ? err.message : "Something went wrong." } })
      } finally {
        running.current.delete(key)
      }
    },
    [remove, update],
  )

  const active = useMemo(() => new Set(items.filter((i) => i.state === "working").map((i) => i.key)), [items])
  const working = active.size > 0
  useEffect(() => {
    if (!working) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [working])

  const api = useMemo(
    () => ({
      start,
      active,
      cards: items.map((i) => <DownloadCard key={i.key} item={i} onClose={() => (i.state === "working" ? running.current.get(i.key)?.abort() : remove(i.key))} />),
    }),
    [start, active, items, remove],
  )
  return <Context.Provider value={api}>{children}</Context.Provider>
}

function DownloadCard({ item: { title, state, step }, onClose }: { item: Item; onClose: () => void }) {
  const Icon = { working: Loader2, done: CircleCheck, failed: CircleAlert }[state]
  const pct = step.total ? Math.round(((step.done ?? 0) / step.total) * 100) : null
  return (
    <Card className="min-w-0 py-4 shadow-lg">
      <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-3 px-4">
        <div className="flex items-start gap-3">
          <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${state === "working" ? "animate-spin" : state === "failed" ? "text-destructive" : ""}`} />
          <div className="min-w-0 flex-1 text-sm" role="status" aria-live="polite">
            <p className="truncate font-medium">{{ working: title, done: "Download complete", failed: "Download failed" }[state]}</p>
            <p className="text-muted-foreground wrap-anywhere">{step.text}</p>
          </div>
          {state === "working" ? (
            <Button variant="outline" size="sm" onClick={onClose}>
              Stop
            </Button>
          ) : (
            <Button variant="ghost" size="icon" className="size-7" aria-label="Close" onClick={onClose}>
              <X />
            </Button>
          )}
        </div>
        {state === "working" && pct !== null && (
          <div className="flex items-center gap-3">
            <Progress value={pct} aria-label={title} />
            <span className="w-9 shrink-0 text-right text-sm text-muted-foreground tabular-nums">{pct}%</span>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
