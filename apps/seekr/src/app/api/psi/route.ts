import { fetchPageSpeed, type PsiResult } from "@overseer/checks/psi"
import { dbConfigured } from "@overseer/db"
import { getSetting } from "@overseer/settings"
import { assertPublicUrl, normalizeInputUrl } from "@/lib/url"

// PageSpeed takes 20 to 60 seconds per run; mobile and desktop run at the same time.
export const maxDuration = 90

export async function POST(request: Request) {
  let url: URL
  try {
    const body = (await request.json()) as { url?: string }
    url = normalizeInputUrl(body.url ?? "")
    assertPublicUrl(url)
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 400 })
  }
  // The key is in Overseer's global settings; PageSpeed also works without one at a low quota.
  const key = dbConfigured() ? await getSetting("psi_api_key").catch(() => null) : process.env.PSI_API_KEY || null
  const settled = await Promise.allSettled([
    fetchPageSpeed(url.toString(), "mobile", key, AbortSignal.timeout(85_000)),
    fetchPageSpeed(url.toString(), "desktop", key, AbortSignal.timeout(85_000)),
  ])
  const results = settled.filter((s): s is PromiseFulfilledResult<PsiResult> => s.status === "fulfilled").map((s) => s.value)
  const errors = settled.filter((s): s is PromiseRejectedResult => s.status === "rejected").map((s) => (s.reason as Error).message)
  if (!results.length) return Response.json({ error: errors[0] ?? "PageSpeed failed." }, { status: 502 })
  return Response.json({ results })
}
