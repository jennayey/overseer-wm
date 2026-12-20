import { NextResponse, type NextRequest } from "next/server"
import { isSettingKey, setSetting } from "@overseer/settings"

// Behind the login (see proxy.ts). Saves one global setting, then goes back to the page.
export async function POST(request: NextRequest) {
  const form = await request.formData()
  const key = String(form.get("key") ?? "")
  const back = new URL("/settings", request.url)
  if (!isSettingKey(key)) {
    back.searchParams.set("error", "unknown")
    return NextResponse.redirect(back, 303)
  }
  try {
    const clear = form.get("clear") === "1"
    await setSetting(key, clear ? "" : String(form.get("value") ?? ""))
    back.searchParams.set("saved", key)
  } catch (err) {
    console.error("saving setting failed", err)
    back.searchParams.set("error", "db")
  }
  return NextResponse.redirect(back, 303)
}
