import { NextResponse, type NextRequest } from "next/server"
import { SESSION_COOKIE } from "@overseer/auth"

// Every app's Log out button posts here, since all apps share the domain.
export async function POST(request: NextRequest) {
  const res = NextResponse.redirect(new URL("/login", request.url), 303)
  res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 })
  return res
}
