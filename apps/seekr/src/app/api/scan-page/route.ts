import { normalizeDisabled } from "@overseer/seekr-kit/checklist.ts"
import { normalizeSpellLists } from "@overseer/seekr-kit/spell-settings.ts"
import { assertPublicUrl, normalizeInputUrl } from "@/lib/url"

// One page per request keeps each call well under Vercel's function time limit.
export const maxDuration = 60

export async function POST(request: Request) {
  let body: { url?: string; rootUrl?: string; ignoreWords?: string[]; spellLists?: unknown; disabledChecks?: unknown }
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 })
  }
  let url: URL
  let root: URL
  try {
    url = normalizeInputUrl(body.url ?? "")
    assertPublicUrl(url)
    root = new URL(body.rootUrl ?? url.toString())
    assertPublicUrl(root)
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 400 })
  }
  const ignoreWords = Array.isArray(body.ignoreWords)
    ? body.ignoreWords.filter((w) => typeof w === "string").slice(0, 500)
    : []
  try {
    // Imported here so a problem loading the browser shows up as a readable error.
    const { scanPage } = await import("@/lib/scanner/scan-page")
    const result = await scanPage(url.toString(), root.toString(), ignoreWords, normalizeSpellLists(body.spellLists), normalizeDisabled(body.disabledChecks))
    return Response.json(result)
  } catch (err) {
    console.error("scan-page failed", err)
    const message = err instanceof Error ? err.message : String(err)
    return Response.json({ error: `Scanner error: ${message.slice(0, 800)}` }, { status: 500 })
  }
}
