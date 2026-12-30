import type { NextConfig } from "next"

import { zoneOrigins } from "./zones.ts"

/**
 * The home app owns the domain. It serves /, /login and /settings itself and forwards
 * each app's path to that app's own deploy (Next.js multi-zones). See zones.ts.
 */
const { origins, warnings } = zoneOrigins(process.env)
for (const w of warnings) console.warn(`[overseer] ${w}`)

const nextConfig: NextConfig = {
  // What this build forwards to, shown by /api/health. Rewrites are fixed when the app is built,
  // so a changed env var needs a redeploy before it takes effect.
  env: { OVERSEER_ZONES_BUILT: JSON.stringify({ origins, warnings }) },
  transpilePackages: [
    "@overseer/ui",
    "@overseer/auth",
    "@overseer/db",
    "@overseer/settings",
    "@overseer/reports",
    "@overseer/seekr-kit",
    "@overseer/supertool-kit",
    "@overseer/dashboard-kit",
  ],
  serverExternalPackages: ["postgres"],
  async rewrites() {
    return Object.entries(origins).flatMap(([path, base]) => {
      return [
        { source: `/${path}`, destination: `${base}/${path}` },
        { source: `/${path}/:path+`, destination: `${base}/${path}/:path+` },
      ]
    })
  },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
}

export default nextConfig
