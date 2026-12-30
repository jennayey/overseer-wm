import path from "node:path"
import type { NextConfig } from "next"

// Seekr is a zone: the Overseer home app forwards /seekr/* here, so every page and asset lives under /seekr.
const nextConfig: NextConfig = {
  basePath: "/seekr",
  cacheComponents: true,
  partialPrefetching: true,
  transpilePackages: [
    "@overseer/ui",
    "@overseer/auth",
    "@overseer/db",
    "@overseer/settings",
    "@overseer/seekr-kit",
    "@overseer/browser",
    "@overseer/projects",
    "@overseer/reports",
    "@overseer/checks",
    "@overseer/crawl",
  ],
  // These packages load files from disk at runtime, so they must not be bundled.
  serverExternalPackages: ["playwright-core", "@sparticuz/chromium", "cspell-lib", "axe-core", "postgres"],
  // Trace from the monorepo root so files pnpm keeps in the root node_modules/.pnpm are found.
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  outputFileTracingIncludes: {
    "/api/scan-page": [
      // playwright-core reads browsers.json and other files from disk at runtime.
      "./node_modules/playwright-core/**/*",
      "./node_modules/axe-core/axe.min.js",
      "./node_modules/@sparticuz/chromium/bin/**/*",
      // cspell loads its dictionaries by path at runtime; with pnpm they sit in the root store.
      "../../node_modules/.pnpm/@cspell+*/node_modules/@cspell/**/*",
    ],
  },
  // Old addresses people may have saved.
  async redirects() {
    return [
      { source: "/scans", destination: "/", permanent: false },
      { source: "/checklist", destination: "/settings", permanent: false },
    ]
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
}

export default nextConfig
