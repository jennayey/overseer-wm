import type { LinkStatus } from "@/lib/types"
import { assertPublicUrl } from "@/lib/url"

const UA = "Mozilla/5.0 (compatible; SeekrWM/0.1; +https://github.com/jennayey/seeker-wm)"
// Sites that commonly block automated requests; a failure here doesn't mean the link is broken.
const BOT_BLOCK_STATUSES = new Set([401, 403, 429, 999])

async function request(url: string, method: "HEAD" | "GET") {
  const res = await fetch(url, {
    method,
    redirect: "follow",
    headers: { "user-agent": UA, accept: "text/html,*/*" },
    signal: AbortSignal.timeout(10_000),
  })
  // Don't download bodies we don't need.
  res.body?.cancel().catch(() => {})
  return res
}

export async function checkLink(url: string): Promise<LinkStatus> {
  try {
    assertPublicUrl(new URL(url))
  } catch (err) {
    return { url, status: null, ok: true, unverified: true, error: (err as Error).message }
  }
  try {
    let res = await request(url, "HEAD")
    if (res.status === 405 || res.status === 501 || res.status >= 400) {
      res = await request(url, "GET")
    }
    const unverified = BOT_BLOCK_STATUSES.has(res.status)
    return {
      url,
      status: res.status,
      ok: res.ok || unverified,
      unverified,
      finalUrl: res.url !== url ? res.url : undefined,
    }
  } catch (err) {
    const message = err instanceof Error ? (err.cause as Error)?.message || err.message : String(err)
    return { url, status: null, ok: false, error: message }
  }
}

export async function checkLinks(urls: string[], concurrency = 8): Promise<LinkStatus[]> {
  const results: LinkStatus[] = new Array(urls.length)
  let next = 0
  async function worker() {
    while (next < urls.length) {
      const i = next++
      results[i] = await checkLink(urls[i])
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, worker))
  return results
}
