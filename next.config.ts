import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // These packages load files from disk at runtime, so they must not be bundled.
  serverExternalPackages: ["playwright-core", "@sparticuz/chromium", "cspell-lib", "axe-core"],
  outputFileTracingIncludes: {
    "/api/scan-page": [
      // playwright-core reads browsers.json and other files from disk at runtime.
      "./node_modules/playwright-core/**/*",
      "./node_modules/axe-core/axe.min.js",
      "./node_modules/@cspell/**/*",
      "./node_modules/@sparticuz/chromium/bin/**/*",
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
