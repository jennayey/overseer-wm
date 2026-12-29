import type { NextRequest } from "next/server"
import { guard } from "@overseer/auth/proxy"

export function proxy(request: NextRequest) {
  return guard(request, { publicPaths: ["/api/health"] })
}

export const config = {
  // Skip static files so CSS, JS and images always load. Next.js needs this written out here.
  // "/" is listed on its own because with a basePath the pattern below does not match the app's root.
  // API paths are always checked, because an address such as /api/images/x.png would slip past the pattern.
  matcher: ["/", "/api/:path*", "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)"],
}
