"use client"

import { useCallback, useRef, useState } from "react"
import { runQueue } from "@overseer/crawl/queue"
import type { PsiResult } from "@overseer/checks/psi"
import type { VisionResult } from "@overseer/checks/vision"
import { type Project, saveLink } from "@overseer/projects/client"
import { saveIfConnected } from "@overseer/projects/save-files"
import { toast } from "@overseer/ui/sonner"
import { driveFiles } from "@/lib/drive-files"
import { buildReport, type SiteInput } from "@/lib/analyze"
import { saveToHistory } from "@/lib/history"
import { type SaveStatus, saveScanToServer } from "@/lib/saved-scans"
import type { LinkStatus, PageResult, Report, ScanOptions } from "@/lib/types"
import { apiUrl } from "@overseer/seekr-kit/base-path.ts"
import { normalizeInputUrl, pageKey } from "@/lib/url"

const PAGE_CONCURRENCY = 3
const LINK_BATCH = 40
const MAX_LINK_CHECKS = 600

export interface ScanProgress {
  phase: "pages" | "links" | "site" | "report"
  done: number
  total: number
  current?: string
}

/** One site in a bulk scan. */
export interface BatchItem {
  url: string
  status: "waiting" | "running" | "done" | "error"
  report?: Report
  saved?: SaveStatus
  error?: string
}

export type ScanState =
  | { status: "idle" }
  | { status: "running"; progress: ScanProgress; batch?: BatchItem[] }
  | { status: "done"; report: Report; saved?: SaveStatus }
  | { status: "batch-done"; batch: BatchItem[] }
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

  const disabled = opts.disabledChecks ?? []
  const on = (group: string) => !disabled.includes(group)
  const siteScan = opts.mode !== "verify"

  // Site level checks start right away and run alongside the page scans.
  const discovered = siteScan
    ? postJson<{ pages: string[]; robotsTxt: string | null; sitemapFound: boolean; llmsFound: boolean }>(
        apiUrl("/api/discover"),
        { url: root.toString(), maxPages: limit },
        signal,
      ).catch(() => null)
    : Promise.resolve(null)
  const psi: Promise<{ results?: PsiResult[]; error?: string }> =
    siteScan && on("pagespeed")
      ? postJson<{ results: PsiResult[] }>(apiUrl("/api/psi"), { url: root.toString() }, signal).catch((e: Error) => ({ error: e.message }))
      : Promise.resolve({})

  const queue: string[] = [...startPages]
  const seen = new Set(startPages.map(pageKey))
  // Crawls start from the sitemap, then follow links (shared crawl package).
  if (opts.mode === "crawl") {
    const d = await discovered
    for (const u of d?.pages ?? []) {
      if (seen.size >= limit) break
      const key = pageKey(u)
      if (!seen.has(key)) {
        seen.add(key)
        queue.push(u)
      }
    }
  }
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
        postJson<PageResult>(apiUrl("/api/scan-page"), { url, rootUrl: root.toString(), ignoreWords: opts.ignoreWords, spellLists: opts.spellLists, disabledChecks: disabled }, signal)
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

  // Gemini looks at the first page's screenshot while links are checked.
  const firstShot = pages.find((p) => p.url === startPages[0])?.screenshot
  const vision: Promise<{ results?: VisionResult[]; error?: string }> =
    siteScan && on("vision") && firstShot && !signal.aborted
      ? fetch(apiUrl("/api/vision"), {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ url: startPages[0], screenshot: firstShot }),
          signal,
        })
          .then(async (r) => (r.status === 204 ? {} : r.ok ? await r.json() : { error: ((await r.json().catch(() => ({}))) as { error?: string }).error ?? `Gemini failed (${r.status})` }))
          .catch((e: Error) => ({ error: e.message }))
      : Promise.resolve({})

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

  let site: SiteInput | undefined
  if (siteScan) {
    progress({ phase: "site", done: 0, total: 1 })
    const [d, p, v] = await Promise.all([discovered, psi, vision])
    site = {
      robotsTxt: d?.robotsTxt ?? null,
      sitemapFound: d?.sitemapFound ?? false,
      llmsFound: d?.llmsFound ?? false,
      psi: p.results,
      psiError: p.error,
      vision: v.results,
      visionError: v.error,
    }
    // If the sitemap lookup failed, don't report missing files we never checked.
    if (!d) opts.disabledChecks = Array.from(new Set([...disabled, "site-files"]))
  }

  progress({ phase: "report", done: 1, total: 1 })
  return buildReport(opts, pages, statuses, startedAt, site)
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

  const start = useCallback(async (options: ScanOptions, project?: Pick<Project, "id" | "name" | "client">) => {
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
    // Connect before showing it as saved, so the report opens with its project.
    if (project && saved.status === "saved") {
      try {
        await saveLink("seekr", report.id, project)
        const { folder, files } = driveFiles(report)
        void saveIfConnected("seekr", report.id, folder, () => files).catch((err: Error) => toast.error("The files weren't saved to Drive", { description: err.message }))
      } catch (err) {
        toast.error(`The scan wasn't connected to ${project.name}`, { description: `${(err as Error).message} You can connect it from the report.` })
      }
    }
    setState((s) => (s.status === "done" && s.report.id === report.id ? { ...s, saved: saved.status } : s))
  }, [])

  /** Bulk scan: one report per URL, one after another, same options for the whole batch. */
  const startBatch = useCallback(async (urls: string[], options: Omit<ScanOptions, "url">) => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const batch: BatchItem[] = urls.map((url) => ({ url, status: "waiting" }))
    const update = (i: number, patch: Partial<BatchItem>, progress?: ScanProgress) => {
      batch[i] = { ...batch[i], ...patch }
      setState((s) => ({
        status: "running",
        batch: [...batch],
        progress: progress ?? (s.status === "running" ? s.progress : { phase: "pages", done: 0, total: 1 }),
      }))
    }
    try {
      await runQueue(
        urls,
        async (url, i) => {
          update(i, { status: "running" })
          try {
            const report = await runScan({ ...options, url }, (p) => update(i, {}, p), controller.signal)
            saveToHistory(report)
            update(i, { status: "done", report, saved: "saving" })
            const saved = await saveScanToServer(report)
            update(i, { saved: saved.status })
          } catch (err) {
            if (controller.signal.aborted) throw err
            update(i, { status: "error", error: (err as Error).message })
          }
        },
        { concurrency: 1, signal: controller.signal },
      )
    } catch {
      // Stopped: keep what finished.
    }
    setState({ status: "batch-done", batch: batch.map((b) => (b.status === "waiting" || b.status === "running" ? { ...b, status: "error", error: "Stopped" } : b)) })
  }, [])

  const show = useCallback((report: Report, saved?: SaveStatus) => setState({ status: "done", report, saved }), [])
  const reset = useCallback(() => setState({ status: "idle" }), [])

  return { state, start, startBatch, stop, show, reset }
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
