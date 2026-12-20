import type { NextConfig } from "next"

// Rover-Dashboard is a zone: the home app forwards /dashboard/* here, so every page and asset lives under /dashboard.
const nextConfig: NextConfig = {
  basePath: "/dashboard",
  transpilePackages: ["@overseer/ui", "@overseer/auth"],
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
}

export default nextConfig
