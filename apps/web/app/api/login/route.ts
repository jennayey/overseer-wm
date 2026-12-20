import { NextResponse, type NextRequest } from "next/server"
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  authConfigured,
  checkPassword,
  createSession,
  safeNextPath,
} from "@overseer/auth"

export async function POST(request: NextRequest) {
  const form = await request.formData()
  const next = safeNextPath(String(form.get("next") ?? ""))
  const back = (error: string) => {
    const url = new URL("/login", request.url)
    url.searchParams.set("next", next)
    url.searchParams.set("error", error)
    return NextResponse.redirect(url, 303)
  }

  if (!authConfigured()) return back("setup")
  const ok = await checkPassword(String(form.get("password") ?? ""))
  if (!ok) {
    // A short pause makes guessing the password slower.
    await new Promise((r) => setTimeout(r, 600))
    return back("wrong")
  }

  const res = NextResponse.redirect(new URL(next, request.url), 303)
  res.cookies.set(SESSION_COOKIE, await createSession(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  })
  return res
}
