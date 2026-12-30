"use client"

import { useEffect, useId, useState, useSyncExternalStore } from "react"
import { ChevronDown, TriangleAlert } from "lucide-react"
import { Button } from "@overseer/ui/button"
import { cn } from "@overseer/ui/utils"
import { missingRows, type SuiteAppId } from "./missing.ts"

/** Every app answers for its own keys and links. They share one domain and one login. */
const SOURCES = {
  home: "/api/setup",
  seekr: "/seekr/api/setup",
  supertool: "/supertool/api/setup",
  dashboard: "/dashboard/api/setup",
} as const
type Source = keyof typeof SOURCES
type Answer = { missing: string[]; at: number; recheckAfter: number }

const CACHE_KEY = "overseer:setup"
/** The dashboard's answer comes from Google Drive, which is slow, so a complete setup isn't asked about on every page. */
const COMPLETE_MS = 5 * 60_000
const RETRY_MS = 30_000

let answers: Partial<Record<Source, Answer>> | null = null
const asked: Partial<Record<Source, number>> = {}
const pending = new Set<Source>()
const listeners = new Set<() => void>()

function read() {
  if (answers) return answers
  try {
    answers = JSON.parse(sessionStorage.getItem(CACHE_KEY) ?? "{}") as Partial<Record<Source, Answer>>
  } catch {
    answers = {}
  }
  return answers
}

function keep(source: Source, missing: string[], sure: boolean) {
  answers = { ...read(), [source]: { missing, at: Date.now(), recheckAfter: sure && !missing.length ? COMPLETE_MS : RETRY_MS } }
  try {
    sessionStorage.setItem(CACHE_KEY, JSON.stringify(answers))
  } catch {}
  listeners.forEach((l) => l())
}

async function ask(source: Source) {
  const turn = (asked[source] = (asked[source] ?? 0) + 1)
  pending.add(source)
  // An app that doesn't answer is not reported as a missing key.
  let missing: string[] = []
  let sure = false
  try {
    const res = await fetch(SOURCES[source], { signal: AbortSignal.timeout(45_000) })
    const data = res.ok ? await res.json() : null
    if (Array.isArray(data?.missing)) {
      missing = data.missing.filter((m: unknown) => typeof m === "string")
      sure = !data.unknown
    }
  } catch {}
  // A newer question, asked after a save, has the right answer.
  if (asked[source] !== turn) return
  pending.delete(source)
  keep(source, missing, sure)
}

function check(now = false) {
  for (const source of Object.keys(SOURCES) as Source[]) {
    const last = read()[source]
    if (now || (!pending.has(source) && (!last || Date.now() - last.at > last.recheckAfter))) void ask(source)
  }
}

/** Call after saving a key or link, so the banner is right immediately. */
export const recheckSettings = () => check(true)

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
const snapshot = () => Object.values(read()).flatMap((a) => a.missing).join(",")

/**
 * The banner under the header of every screen while a key or link is missing. It has no close
 * button on purpose: it goes away when everything is filled in. One missing item is shown right
 * away; more than that would take over two lines, so the list opens with See details.
 */
export function MissingSettings({ app }: { app: SuiteAppId }) {
  const [open, setOpen] = useState(false)
  const listId = useId()
  const missing = useSyncExternalStore(subscribe, snapshot, () => "")
  useEffect(() => {
    const again = () => check()
    again()
    // Someone may have just fixed it in another tab.
    window.addEventListener("focus", again)
    return () => window.removeEventListener("focus", again)
  }, [])

  const rows = missingRows(missing.split(","), app)
  if (!rows.length) return null
  const folds = rows.length > 1
  return (
    <section aria-label="Missing settings" className="mx-4 rounded-lg border bg-muted/50 px-4 py-2 text-sm sm:mx-8">
      <div className="flex min-h-8 items-center gap-3">
        <TriangleAlert aria-hidden className="size-5 shrink-0 fill-yellow-400" />
        <p className="min-w-0 flex-1 font-medium">{folds ? `${rows.length} API keys or links are missing` : "An API key or link is missing"}</p>
        {folds && (
          <Button variant="outline" size="sm" aria-expanded={open} aria-controls={listId} onClick={() => setOpen(!open)}>
            {open ? "Hide details" : "See details"}
            <ChevronDown aria-hidden className={cn("transition-transform motion-reduce:transition-none", open && "rotate-180")} />
          </Button>
        )}
      </div>
      <ul id={listId} hidden={folds && !open} className={cn("grid gap-1 pl-8 [&[hidden]]:hidden", folds && "mt-2 border-t pt-2 pl-0")}>
        {rows.map((row) => (
          <li key={row.name} className="flex min-h-7 items-center justify-between gap-4">
            <span className="min-w-0 text-muted-foreground wrap-anywhere">
              <span className="text-foreground">{row.label}</span>
              {row.how && <>. {row.how}</>}
            </span>
            <Button asChild variant="outline" size="xs" className="shrink-0">
              {/* A plain link: the page may belong to another app. */}
              <a href={row.href} {...(row.newTab ? { target: "_blank", rel: "noreferrer" } : {})}>
                {row.action}
              </a>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
