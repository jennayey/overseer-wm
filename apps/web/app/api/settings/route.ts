import { dbErrorResponse } from "@overseer/db"
import { isSettingKey, setSetting, summarizeSettings } from "@overseer/settings"

// Behind the login (see proxy.ts). Never answers with a key itself. The settings page of every app calls it.
export async function GET() {
  try {
    return Response.json({ settings: await summarizeSettings() }, { headers: { "cache-control": "no-store" } })
  } catch (err) {
    return dbErrorResponse(err)
  }
}

// Behind the login (see proxy.ts). Saves one global setting, or removes it when value is empty.
// Answers with the summary only, never the key itself.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const key = String(body?.key ?? "")
  if (!isSettingKey(key) || typeof body.value !== "string") {
    return Response.json({ error: "Unknown setting." }, { status: 400 })
  }
  try {
    await setSetting(key, body.value)
    return Response.json({ setting: (await summarizeSettings()).find((s) => s.key === key) })
  } catch (err) {
    return dbErrorResponse(err)
  }
}
