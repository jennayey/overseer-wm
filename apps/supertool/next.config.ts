import path from "node:path"
import type { NextConfig } from "next"

const browser = ["./node_modules/playwright-core/**/*", "./node_modules/@sparticuz/chromium/bin/**/*"]
const fonts = ["./node_modules/@fontsource-variable/inter/files/inter-latin*-wght-normal.woff2"]

// Supertool is a zone: the home app forwards /supertool/* here, so every page and asset lives under /supertool.
const nextConfig: NextConfig = {
  basePath: "/supertool",
  transpilePackages: ["@overseer/ui", "@overseer/auth", "@overseer/db", "@overseer/settings", "@overseer/supertool-kit", "@overseer/browser", "@overseer/projects", "@overseer/reports", "@overseer/checks", "@overseer/crawl"],
  // These packages load files from disk at runtime, so they must not be bundled.
  serverExternalPackages: ["playwright-core", "@sparticuz/chromium", "axe-core", "postgres"],
  // Trace from the monorepo root so files pnpm keeps in the root node_modules/.pnpm are found.
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  outputFileTracingIncludes: {
    "/api/scan/page": [...browser, "./node_modules/axe-core/axe.min.js"],
    "/api/audits/*/screenshot": [...browser, "./node_modules/axe-core/axe.min.js"],
    "/api/audits/*/page-file": [...browser, ...fonts],
    "/api/audits/*/pdf": [...browser, ...fonts],
    "/api/proposals/*/pdf": [...browser, ...fonts],
    "/api/fonts/*": fonts,
  },
  // Old addresses people may have saved.
  async redirects() {
    return [
      { source: "/checklist", destination: "/settings", permanent: false },
      { source: "/partners", destination: "/settings?tab=partners", permanent: false },
      { source: "/cases", destination: "/settings?tab=cases", permanent: false },
    ]
  },
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
}

export default nextConfig
