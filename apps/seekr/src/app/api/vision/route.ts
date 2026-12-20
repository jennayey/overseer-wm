import { analyzeScreenshot, QA_CRITERIA } from "@overseer/checks/vision"
import { dbConfigured } from "@overseer/db"
import { getSetting } from "@overseer/settings"

export const maxDuration = 60

/** Gemini visual checks on one screenshot. Skipped (204) when no Gemini key is set. */
export async function POST(request: Request) {
  let body: { url?: string; screenshot?: string }
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 })
  }
  const m = /^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/=]+)$/.exec(body.screenshot ?? "")
  if (!m || !body.url) return Response.json({ error: "A page URL and a screenshot are needed." }, { status: 400 })
  if (m[2].length > 6_000_000) return Response.json({ error: "The screenshot is too large." }, { status: 413 })
  const apiKey = dbConfigured() ? await getSetting("gemini_api_key").catch(() => null) : process.env.GEMINI_API_KEY || null
  if (!apiKey) return new Response(null, { status: 204 })
  try {
    const results = await analyzeScreenshot({
      imageBase64: m[2],
      mimeType: m[1] as "image/jpeg" | "image/png",
      pageUrl: body.url,
      criteria: QA_CRITERIA,
      apiKey,
      model: process.env.GEMINI_MODEL || undefined,
      signal: AbortSignal.timeout(55_000),
    })
    return Response.json({ results })
  } catch (err) {
    return Response.json({ error: (err as Error).message }, { status: 502 })
  }
}
