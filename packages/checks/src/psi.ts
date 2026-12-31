import type { CheckFinding } from "./types.ts"

/**
 * PageSpeed Insights (moved from Supertool), shared by Seekr and Supertool.
 * The API works without a key at a low quota; the key lives in global settings.
 * API docs: https://developers.google.com/speed/docs/insights/v5/get-started
 */

export type Strategy = "mobile" | "desktop"

export interface PsiResult {
  strategy: Strategy
  scores: { performance: number | null; accessibility: number | null; seo: number | null }
  metrics: Record<string, string | null>
  /** Extra Lighthouse audits, used by Supertool proposals ("why the site is slow"). */
  details?: Record<string, string | null>
}

export class PsiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function fetchPageSpeed(url: string, strategy: Strategy, apiKey?: string | null, signal?: AbortSignal): Promise<PsiResult> {
  const endpoint = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed")
  endpoint.searchParams.set("url", url)
  endpoint.searchParams.set("strategy", strategy)
  for (const c of ["performance", "accessibility", "seo"]) endpoint.searchParams.append("category", c)
  if (apiKey) endpoint.searchParams.set("key", apiKey)
  const res = await fetch(endpoint, { signal })
  if (!res.ok) {
    let detail = ""
    try {
      const j = (await res.json()) as { error?: { message?: string } }
      detail = j.error?.message ?? ""
    } catch {}
    const hint = res.status === 429 ? " The free quota is used up; add a PageSpeed key in Dashboard settings." : ""
    throw new PsiError(`PageSpeed returned ${res.status}${detail ? `: ${detail.slice(0, 200)}` : ""}.${hint}`, res.status)
  }
  const json = (await res.json()) as {
    lighthouseResult?: {
      categories?: Record<string, { score: number | null }>
      audits?: Record<string, { displayValue?: string }>
    }
  }
  const lh = json.lighthouseResult
  if (!lh) throw new PsiError("PageSpeed returned no Lighthouse data.", 502)
  const cat = (name: string) => {
    const s = lh.categories?.[name]?.score
    return typeof s === "number" ? Math.round(s * 100) : null
  }
  const audit = (id: string) => lh.audits?.[id]?.displayValue ?? null
  return {
    strategy,
    scores: { performance: cat("performance"), accessibility: cat("accessibility"), seo: cat("seo") },
    metrics: {
      "First Contentful Paint": audit("first-contentful-paint"),
      "Largest Contentful Paint": audit("largest-contentful-paint"),
      "Total Blocking Time": audit("total-blocking-time"),
      "Cumulative Layout Shift": audit("cumulative-layout-shift"),
      "Speed Index": audit("speed-index"),
    },
    details: {
      timeToInteractive: audit("interactive"),
      interactionToNextPaint: audit("interaction-to-next-paint") ?? audit("experimental-interaction-to-next-paint"),
      unusedJavascript: audit("unused-javascript"),
      unusedCss: audit("unused-css-rules"),
      modernImages: audit("modern-image-formats"),
      fontDisplay: audit("font-display"),
    },
  }
}

/** Below this performance score a page counts as slow (Lighthouse marks 0 to 49 as poor). */
export const SLOW_SCORE = 50

export function psiFindings(results: PsiResult[], url: string): CheckFinding[] {
  const slow = results.filter((r) => r.scores.performance !== null && r.scores.performance < SLOW_SCORE)
  if (!slow.length) return []
  return [
    {
      rule: "psi-slow",
      title: "Slow PageSpeed score",
      category: "errors",
      severity: "warning",
      message: `${url}: ${slow.map((r) => `${r.strategy} performance ${r.scores.performance}`).join(", ")} (below ${SLOW_SCORE}).`,
      fix: "Compress and resize images, lazy load below-the-fold media, and remove unused scripts.",
    },
  ]
}
