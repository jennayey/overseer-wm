import { runQueue } from "@overseer/crawl/queue"
import { ApiError, call } from "@overseer/supertool-kit/client.ts"
import type { CheckResult } from "@overseer/supertool-kit/proposals/types.ts"
import { type CustomScan, FULL_SCAN } from "./custom.ts"
import { teamPhotoVerdict } from "./merge.ts"
import { DEFAULT_PAGES, pickPages, teamPages } from "./pages.ts"
import type { PageScan, PageSpeedData, SiteFiles } from "./types.ts"

/**
 * Runs one audit from the browser, one small request at a time, because Vercel stops a request
 * after 5 minutes. Steps that fail are noted on the audit instead of ending it.
 */

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const t = setTimeout(resolve, ms)
    signal.addEventListener("abort", () => (clearTimeout(t), reject(new DOMException("Stopped", "AbortError"))), { once: true })
  })

type Problem = { label: string; detail: string }
type PageAnswer = { scan?: PageScan; problem?: Problem }
type VisionAnswer = { results: Record<string, CheckResult> | null; reason?: string }

/** Tries again after a dropped connection, a crash or a rate limit. */
export async function retry<T>(work: () => Promise<T>, signal: AbortSignal, waits: number[]): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await work()
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 400
      if (signal.aborted || i >= waits.length || !(status === 0 || status === 429 || status >= 500)) throw err
      await sleep(status === 429 ? Math.max(waits[i], 20_000) : waits[i], signal)
    }
  }
}

export async function runAudit(id: string, opts: { maxPages?: number; custom?: CustomScan; signal: AbortSignal; onStep: (step: string) => void }): Promise<"done" | "failed"> {
  const { signal, onStep, custom = FULL_SCAN } = opts
  const post = <T,>(path: string, body: object, waits = [2_000]) => retry(() => call<T>(path, { body: { id, ...body }, signal }), signal, waits)
  const finish = async (body: object) => (await post<{ status: "done" | "failed" }>("/api/scan/finish", body, [1_000, 4_000])).status
  const notes: string[] = []
  const note = (what: string) => (err: unknown) => {
    if (signal.aborted) throw err
    notes.push(`${what}: ${err instanceof Error ? err.message : "failed"}`)
    return null
  }

  onStep("Finding pages")
  const found = await post<{ url: string; pages: string[]; site: SiteFiles }>("/api/scan/discover", {})
  const home = found.url

  // The home page goes first, so a blocked or broken site stops here.
  onStep("Scanning the home page")
  let first: PageAnswer
  try {
    first = await post<PageAnswer>("/api/scan/page", { url: home, home: true })
  } catch (err) {
    if (signal.aborted) throw err
    return finish({ problem: { label: "Scan failed", detail: err instanceof Error ? err.message : "The home page could not be scanned." } })
  }
  if (!first.scan) return finish({ problem: first.problem })

  const speedJob = custom.off.includes("pagespeed") ? Promise.resolve(null) : post<{ speed: PageSpeedData | null; error: string | null }>("/api/scan/psi", {}).catch(note("PageSpeed"))
  speedJob.catch(() => {})
  const max = opts.maxPages ?? DEFAULT_PAGES
  const urls = pickPages(home, [...found.pages, ...(first.scan.links ?? [])], max)
  let done = 1
  onStep(`Scanning pages, ${done} of ${urls.length + 1}`)
  const rest = await runQueue(
    ["mobile", ...urls],
    async (url): Promise<PageScan | null> => {
      if (url === "mobile") {
        await post("/api/scan/page", { url: home, mobile: true }).catch(note("Mobile screenshot"))
        return null
      }
      let answer: PageAnswer
      try {
        answer = await post<PageAnswer>("/api/scan/page", { url })
      } catch (err) {
        if (signal.aborted) throw err
        answer = { problem: { label: "Failed", detail: err instanceof Error ? err.message : "Failed" } }
      }
      onStep(`Scanning pages, ${++done} of ${urls.length + 1}`)
      return answer.scan ?? { url, finalUrl: url, title: "", status: null, error: `${answer.problem?.label}: ${answer.problem?.detail}`, findings: [], checks: {}, images: 0, missingAlt: 0 }
    },
    { concurrency: 2, signal },
  )
  const pages = [first.scan, ...rest.flatMap((r) => (r.ok && r.value ? [r.value] : []))]
  delete pages[0].links

  const visual = !custom.off.includes("visual")
  if (visual) onStep("Looking at the design")
  const look = (kind: string, page: string) => post<VisionAnswer>("/api/scan/vision", { kind, page, custom }, [20_000, 40_000]).catch(note("Visual checks"))
  const desktop = visual ? await look("desktop", home) : null
  let mobile: VisionAnswer | null = null
  if (desktop?.reason === "no-key") notes.push("Visual checks were skipped because no Gemini key is saved in Dashboard settings.")
  else if (visual) {
    mobile = await look("mobile", home)
    const dedicated = teamPages(pages.filter((p) => !p.error).map((p) => p.url))
    const answers: { url: string; pass: boolean | null; detail: string }[] = []
    for (const url of dedicated.length ? dedicated : [home]) {
      const r = (await look("team", url))?.results?.teamPhotos
      if (r) answers.push({ url, pass: r.pass, detail: r.detail ?? "" })
      if (r?.pass) break
    }
    const team = teamPhotoVerdict(answers, dedicated.length > 0)
    if (team && desktop?.results) desktop.results.teamPhotos = team
  }

  if (!custom.off.includes("pagespeed")) onStep("Waiting for PageSpeed")
  const speed = await speedJob
  if (speed?.error) notes.push(`PageSpeed: ${speed.error}`)

  onStep("Saving")
  return finish({ custom, pages, site: found.site, speed: speed?.speed ?? null, desktop: desktop?.results ?? null, mobile: mobile?.results ?? null, notes: [...new Set(notes)] })
}
