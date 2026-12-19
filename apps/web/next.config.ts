import type { NextConfig } from "next"

/**
 * The home app owns the domain. It serves /, /login and /settings itself and forwards
 * each app's path to that app's own deploy (Next.js multi-zones).
 * Locally the zones run on ports 3001 to 3003.
 */
const zones = {
  seekr: process.env.SEEKR_URL || "http://localhost:3001",
  dashboard: process.env.DASHBOARD_URL || "http://localhost:3002",
  supertool: process.env.SUPERTOOL_URL || "http://localhost:3003",
}

const nextConfig: NextConfig = {
  transpilePackages: ["@overseer/ui", "@overseer/auth", "@overseer/db", "@overseer/settings"],
  serverExternalPackages: ["postgres"],
  async rewrites() {
    return Object.entries(zones).flatMap(([path, origin]) => {
      const base = origin.replace(/\/+$/, "")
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
