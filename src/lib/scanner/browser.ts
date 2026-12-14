import type { Browser } from "playwright-core"
import { chromium } from "playwright-core"

let browserPromise: Promise<Browser> | null = null

/**
 * One shared headless Chromium per server instance.
 * Locally it uses CHROME_PATH (or a system Chrome); on Vercel it uses @sparticuz/chromium.
 */
export async function getBrowser(): Promise<Browser> {
  if (browserPromise) {
    const b = await browserPromise.catch(() => null)
    if (b && b.isConnected()) return b
  }
  browserPromise = launch()
  return browserPromise
}

async function launch(): Promise<Browser> {
  const onServerless = !!process.env.VERCEL || !!process.env.AWS_LAMBDA_FUNCTION_NAME
  if (onServerless) {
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
