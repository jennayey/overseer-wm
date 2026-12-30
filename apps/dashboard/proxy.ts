import type { NextRequest } from "next/server"
import { guard } from "@overseer/auth/proxy"

export function proxy(request: NextRequest) {
  // The scheduled alerts check has no login. It checks CRON_SECRET itself.
  return guard(request, { publicPaths: ["/api/health", "/api/cron/alerts"] })
}

export const config = {
  // Skip static files so CSS, JS and images always load. Next.js needs this written out here.
  // "/" is listed on its own because with a basePath the pattern below does not match the app's root.
  matcher: ["/", "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)"],
}
