import { NextResponse, type NextRequest } from "next/server"
import { SESSION_COOKIE, verifySession } from "./session.ts"

export type GuardOptions = {
  /** Paths (after any basePath) that stay open without a login, such as a health check. */
  publicPaths?: (string | RegExp)[]
}

/**
 * Proxy guard shared by every app. Pages redirect to the home app's /login;
 * API routes answer 401 so the UI can show a message instead of HTML.
 *
 * Login lives on the home app. When a zone is opened through the shared domain, "/login"
 * reaches it. OVERSEER_URL can point there when a zone is opened on its own address.
 */
export async function guard(request: NextRequest, options: GuardOptions = {}) {
  const { pathname, search, basePath } = request.nextUrl
  const isPublic = (options.publicPaths ?? []).some((p) =>
    typeof p === "string" ? pathname === p || pathname.startsWith(`${p}/`) : p.test(pathname),
  )
  if (isPublic) return NextResponse.next()

  if (await verifySession(request.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next()

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Please log in again." }, { status: 401 })
  }

  const base = process.env.OVERSEER_URL || request.nextUrl.origin
  const login = new URL("/login", base)
  login.searchParams.set("next", `${basePath}${pathname}${search}`)
  return NextResponse.redirect(login)
}

