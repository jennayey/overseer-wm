import type { NextConfig } from "next"

// Seekr is a zone: the home app forwards /seekr/* here, so every page and asset lives under /seekr.
const nextConfig: NextConfig = {
  basePath: "/seekr",
  transpilePackages: ["@overseer/ui", "@overseer/auth"],
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
}

export default nextConfig
