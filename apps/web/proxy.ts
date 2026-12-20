import type { NextRequest } from "next/server"
import { guard } from "@overseer/auth/proxy"

export function proxy(request: NextRequest) {
  return guard(request, { publicPaths: ["/login", "/api/login", "/api/logout", "/api/health"] })
}

export const config = {
  // Zone paths are checked by each zone's own proxy, so they are skipped here.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|seekr|dashboard|supertool|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)",
  ],
}
