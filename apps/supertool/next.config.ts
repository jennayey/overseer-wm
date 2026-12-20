import type { NextConfig } from "next"

// Supertool is a zone: the home app forwards /supertool/* here, so every page and asset lives under /supertool.
const nextConfig: NextConfig = {
  basePath: "/supertool",
  transpilePackages: ["@overseer/ui", "@overseer/auth"],
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
}

export default nextConfig
