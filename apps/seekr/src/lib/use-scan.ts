"use client"

import { useCallback, useRef, useState } from "react"
import { buildReport } from "@/lib/analyze"
import { saveToHistory } from "@/lib/history"
import { type SaveStatus, saveScanToServer } from "@/lib/saved-scans"
import type { LinkStatus, PageResult, Report, ScanOptions } from "@/lib/types"
import { apiUrl } from "@/lib/base-path"
import { normalizeInputUrl, pageKey } from "@/lib/url"

const PAGE_CONCURRENCY = 3
const LINK_BATCH = 40
const MAX_LINK_CHECKS = 600

export interface ScanProgress {
  phase: "pages" | "links" | "report"
  done: number
  total: number
  current?: string
}

export type ScanState =
  | { status: "idle" }
  | { status: "running"; progress: ScanProgress }
  | { status: "done"; report: Report; saved?: SaveStatus }
  | { status: "error"; error: string }

async function postJson<T>(url: string, body: unknown, signal: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal,
  })
  const text = await res.text()
  let data: { error?: string } = {}
  try {
    data = JSON.parse(text)
  } catch {
    // Not JSON: usually a platform error page (timeout, crash). Show its start so it can be diagnosed.
    if (!res.ok) {
      const hint = res.status === 504 ? " The scan took longer than the server allows." : ""
      throw new Error(`Request failed (${res.status} ${res.statusText}).${hint} ${text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 300)}`)
    }
  }
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`)
  return data as T
}

/**
 * Runs a scan from the browser: one server call per page (so each call stays
 * short enough for serverless limits), then batched link checks, then the report.
 */
export async function runScan(
  options: ScanOptions,
  progress: (p: ScanProgress) => void,
  signal: AbortSignal,
): Promise<Report> {
  const startedAt = new Date().toISOString()

  const root = normalizeInputUrl(options.url)
  const opts: ScanOptions = { ...options, url: root.toString() }
  // Verify mode rescans only the given pages and does not follow links.
  const startPages = opts.mode === "verify" && opts.pages?.length ? unique(opts.pages) : [root.toString()]
  const limit =
    opts.mode === "single" ? 1 : opts.mode === "verify" ? startPages.length : Math.max(1, Math.min(opts.maxPages, 200))

  const queue: string[] = [...startPages]
  const seen = new Set(startPages.map(pageKey))
  const pages: PageResult[] = []
  let inFlight = 0

  progress({ phase: "pages", done: 0, total: startPages.length, current: startPages[0] })

  // ---- Pages ----
  await new Promise<void>((resolve) => {
    const pump = () => {
      if (signal.aborted && inFlight === 0) return resolve()
      while (!signal.aborted && inFlight < PAGE_CONCURRENCY && queue.length) {
        const url = queue.shift()!
        inFlight++
        progress({ phase: "pages", done: pages.length, total: Math.min(seen.size, limit), current: url })
        postJson<PageResult>(apiUrl("/api/scan-page"), { url, rootUrl: root.toString(), ignoreWords: opts.ignoreWords, spellLists: opts.spellLists }, signal)
          .then((result) => {
            pages.push(result)
            if (opts.mode === "crawl") {
              for (const link of result.internalLinks) {
                if (seen.size >= limit) break
                const key = pageKey(link)
                if (!seen.has(key)) {
                  seen.add(key)
                  queue.push(link)
                }
              }
            }
          })
          .catch((err: Error) => {
            if (signal.aborted) return
            pages.push(failedPage(url, err.message))
          })
          .finally(() => {
            inFlight--
            progress({ phase: "pages", done: pages.length, total: Math.min(seen.size, limit) })
            if (inFlight === 0 && (queue.length === 0 || signal.aborted)) resolve()
            else pump()
          })
      }
      if (inFlight === 0 && queue.length === 0) resolve()
    }
    pump()
  })

  if (!pages.length) throw new Error("Scan was stopped before any page finished.")

  // ---- Links ----
  const statuses: LinkStatus[] = []
  const scannedStatus = new Map<string, PageResult>()
  for (const p of pages) scannedStatus.set(pageKey(p.url), p)
  const toCheck: string[] = []
  const uniqueLinks = new Set(pages.flatMap((p) => p.links.map((l) => l.url)))
  for (const url of uniqueLinks) {
    const scanned = scannedStatus.get(pageKey(url))
    if (scanned) {
      statuses.push({
        url,
        status: scanned.status,
        ok: !scanned.error && (scanned.status === null || scanned.status < 400),
        error: scanned.error,
      })
    } else if (toCheck.length < MAX_LINK_CHECKS) {
      toCheck.push(url)
    }
  }
  if (!signal.aborted) {
    for (let i = 0; i < toCheck.length; i += LINK_BATCH * 2) {
      if (signal.aborted) break
      progress({ phase: "links", done: i, total: toCheck.length })
      const batches = [toCheck.slice(i, i + LINK_BATCH), toCheck.slice(i + LINK_BATCH, i + LINK_BATCH * 2)].filter((b) => b.length)
      const results = await Promise.all(
        batches.map((urls) =>
          postJson<{ results: LinkStatus[] }>(apiUrl("/api/check-links"), { urls }, signal)
            .then((r) => r.results)
            .catch(() => [] as LinkStatus[]),
        ),
      )
      statuses.push(...results.flat())
    }
  }

  progress({ phase: "report", done: 1, total: 1 })
  return buildReport(opts, pages, statuses, startedAt)
}

function unique(list: string[]) {
  const seen = new Set<string>()
  return list.filter((u) => {
    const k = pageKey(u)
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/** React state wrapper around runScan for the main scan page. */
export function useScan() {
  const [state, setState] = useState<ScanState>({ status: "idle" })
  const abortRef = useRef<AbortController | null>(null)

  const stop = useCallback(() => abortRef.current?.abort(), [])

  const start = useCallback(async (options: ScanOptions) => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    let report: Report
    try {
      report = await runScan(options, (p) => setState({ status: "running", progress: p }), controller.signal)
    } catch (err) {
      setState({ status: "error", error: (err as Error).message })
      return
    }
    saveToHistory(report)
    setState({ status: "done", report, saved: "saving" })
    const saved = await saveScanToServer(report)
    setState((s) => (s.status === "done" && s.report.id === report.id ? { ...s, saved: saved.status } : s))
  }, [])

  const show = useCallback((report: Report) => setState({ status: "done", report }), [])
  const reset = useCallback(() => setState({ status: "idle" }), [])

  return { state, start, stop, show, reset }
}

function failedPage(url: string, error: string): PageResult {
  return {
    url,
    finalUrl: url,
    status: null,
    title: "",
    findings: [
      {
        rule: "page-load-failed",
        title: "Page failed to load",
        category: "errors",
        severity: "critical",
        message: error,
        page: url,
      },
    ],
    internalLinks: [],
    links: [],
    fragmentLinks: [],
    anchorIds: [],
    styles: { elements: 0, colors: {}, backgrounds: {}, fonts: {}, fontSizes: {}, spacing: {} },
    durationMs: 0,
    error,
  }
}
