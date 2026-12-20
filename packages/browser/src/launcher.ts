import type { Browser } from "playwright-core"
import { chromium } from "playwright-core"

/**
 * Shared headless Chromium launcher for Seekr and Supertool (moved from Seekr).
 * One browser per server instance. Locally it uses CHROME_PATH (or a system Chrome);
 * on Vercel or other serverless hosts it uses @sparticuz/chromium.
 *
 * Apps that use this must list "playwright-core" and "@sparticuz/chromium" in
 * serverExternalPackages and include their files in outputFileTracingIncludes.
 */
let browserPromise: Promise<Browser> | null = null

export async function getBrowser(): Promise<Browser> {
  if (browserPromise) {
    const b = await browserPromise.catch(() => null)
    if (b && b.isConnected()) return b
  }
  browserPromise = launch()
  return browserPromise
}

export function onServerless(env: Record<string, string | undefined> = process.env) {
  return !!env.VERCEL || !!env.AWS_LAMBDA_FUNCTION_NAME || !!env.NETLIFY
}

async function launch(): Promise<Browser> {
  if (onServerless()) {
    const sparticuz = (await import("@sparticuz/chromium")).default
    return chromium.launch({
      args: sparticuz.args,
      executablePath: await sparticuz.executablePath(),
      headless: true,
    })
  }
  return chromium.launch({
    headless: true,
    executablePath: process.env.CHROME_PATH || undefined,
    channel: process.env.CHROME_PATH ? undefined : "chrome",
  })
}
