import "server-only"
import { readFile } from "node:fs/promises"
import path from "node:path"
import type { BrowserContext, Page } from "playwright-core"
import { getBrowser } from "@overseer/browser"
import { detectBlockedSite, explainNavigationError } from "@overseer/browser/blocked"
import { assertPublicUrl } from "@overseer/browser/url-guard"
import { runPageChecks } from "@overseer/checks/collect"
import { isCrawlable, isSameSite, stripHash } from "@overseer/crawl/links"
import { codeChecks, socialProfiles } from "../audit/business.ts"
import { isKeyPage } from "../audit/pages.ts"
import { contentText, type PageText } from "../audit/project-files.ts"
import type { PageScan, PageSeo } from "../audit/types.ts"
import type { Viewport } from "./shots.ts"

/** Opens pages of a client's site in headless Chromium. Imported lazily, because it loads the browser. */

const SIZE = { desktop: { width: 1366, height: 900 }, mobile: { width: 390, height: 844 } }
const AGENT = {
  desktop: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36",
  mobile: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
}
const MAX_SHOT_HEIGHT = 6000

/** The site itself failed (not our scanner), said in plain words. */
export class SiteProblem extends Error {
  label: string
  constructor(label: string, detail: string) {
    super(detail)
    this.label = label
  }
}

const allowed = (url: string) => {
  try {
    const u = new URL(url)
    if (!["http:", "https:"].includes(u.protocol)) return true // data: and blob: never leave the page
    assertPublicUrl(u)
    return true
  } catch {
    return false
  }
}

async function openPage<T>(
  url: string,
  viewport: Viewport,
  work: (o: { page: Page; context: BrowserContext; status: number | null; headers: Record<string, string>; requested: string[]; html: string }) => Promise<T>,
): Promise<T> {
  const context = await (await getBrowser()).newContext({ viewport: SIZE[viewport], userAgent: AGENT[viewport], isMobile: viewport === "mobile", hasTouch: viewport === "mobile" })
  try {
    // The page may redirect or load things, so private addresses are blocked for every request.
    await context.route((u) => !allowed(u.href), (route) => route.abort())
    const page = await context.newPage()
    const requested: string[] = []
    page.on("request", (r) => requested.length < 500 && requested.push(r.url()))
    let status: number | null = null
    let headers: Record<string, string> = {}
    try {
      const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 })
      status = res?.status() ?? null
      headers = res?.headers() ?? {}
      await page.waitForLoadState("load", { timeout: 10_000 }).catch(() => {})
      await page.waitForLoadState("networkidle", { timeout: 4_000 }).catch(() => {})
    } catch (err) {
      const message = err instanceof Error ? err.message.split("\n")[0] : String(err)
      throw new SiteProblem("Site unreachable", explainNavigationError(message) ?? message)
    }
    assertPublicUrl(new URL(page.url()))
    if (status && status >= 500) throw new SiteProblem(`HTTP ${status}`, `The site returned a server error (HTTP ${status}).`)
    let html = await page.content()
    let blocked = detectBlockedSite(html)
    if (blocked) {
      // Some challenge pages let the visitor through after a few seconds.
      await page.waitForTimeout(6_000)
      html = await page.content()
      blocked = detectBlockedSite(html)
      if (blocked) throw new SiteProblem(blocked.label, blocked.detail)
    }
    return await work({ page, context, status, headers, requested, html })
  } finally {
    await context.close().catch(() => {})
  }
}

/** Scrolls through the page so lazy images load and scroll animations finish, then goes back up. */
async function settle(page: Page) {
  await page
    .evaluate(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      if (document.fonts) await Promise.race([document.fonts.ready, wait(3000)]);
      const step = Math.round(innerHeight * 0.8);
      for (let y = 0; y < Math.min(document.body.scrollHeight, ${MAX_SHOT_HEIGHT * 1.5}); y += step) { scrollTo(0, y); await wait(120); }
      scrollTo(0, 0);
    })()`)
    .catch(() => {})
  await page.waitForTimeout(500)
  await page.addStyleTag({ content: "*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition-duration:0s!important;transition-delay:0s!important}" }).catch(() => {})
}

async function capture(page: Page, viewport: Viewport, full: boolean): Promise<Buffer> {
  const { width, height } = SIZE[viewport]
  if (!full) return page.screenshot({ type: "jpeg", quality: 60 })
  const tall = await page.evaluate<number>("Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0)")
  return page.screenshot({ type: "jpeg", quality: 65, fullPage: true, clip: { x: 0, y: 0, width, height: Math.min(Math.max(tall, height), MAX_SHOT_HEIGHT) } })
}

export async function takeShot(url: string, viewport: Viewport, full: boolean): Promise<Buffer> {
  return openPage(url, viewport, async ({ page }) => {
    await settle(page)
    return capture(page, viewport, full)
  })
}

let axe: Promise<string> | null = null
const axeSource = () => (axe ??= readFile(path.join(process.cwd(), "node_modules/axe-core/axe.min.js"), "utf8"))

export async function scanPage(url: string, home: boolean): Promise<{ scan: PageScan; shot: Buffer | null }> {
  return openPage(url, "desktop", async ({ page, status, headers, requested, html: first }) => {
    await settle(page)
    const shot = await capture(page, "desktop", home || isKeyPage(url)).catch(() => null)
    const html = await page.content().catch(() => first)
    const finalUrl = page.url()
    const shared = await runPageChecks(page, { finalUrl, html, requested, headers, axeSource: await axeSource() })
    const { facts } = shared
    const seo: PageSeo = {
      title: facts.title,
      description: facts.meta.description ?? "",
      canonical: facts.canonical ?? "",
      robots: facts.meta.robots ?? "",
      ogTitle: facts.meta["og:title"] ?? "",
      ogImage: facts.meta["og:image"] ?? "",
      h1Count: facts.h1.length,
      lang: facts.lang,
      jsonLdTypes: facts.jsonLdTypes,
    }
    const links = home ? await page.evaluate<string[]>("Array.from(document.querySelectorAll('a[href]')).map((a) => a.href).slice(0, 1000)").catch(() => []) : []
    const scan: PageScan = {
      url,
      finalUrl,
      title: facts.title,
      status,
      seo,
      findings: shared.findings.slice(0, 200).map(({ rule, title, category, severity, message, fix, selector }) => ({ rule, title, category, severity, message: message.slice(0, 500), fix, selector: selector?.slice(0, 200) })),
      checks: codeChecks({ url: finalUrl, html, requested, seo }),
      social: { profiles: socialProfiles(html), blocked: false },
      trackers: shared.trackers,
      images: facts.images.length,
      missingAlt: facts.images.filter((i) => !i.alt).length,
      ...(home ? { platform: shared.platform, og: shared.og, links: [...new Set(links.filter((l) => isSameSite(l, finalUrl) && isCrawlable(l)).map(stripHash))].slice(0, 300) } : {}),
    }
    return { scan, shot }
  })
}

/** One visit to a page that brings back everything the project download keeps of it. Nothing is stored. */
export async function pageBundle(url: string): Promise<{ html: string; mhtml: string; text: string; shot: Buffer | null }> {
  return openPage(url, "desktop", async ({ page, context }) => {
    await settle(page)
    const shot = await capture(page, "desktop", true).catch(() => null)
    const html = await page.content()
    const cdp = await context.newCDPSession(page)
    const { data: mhtml } = (await cdp.send("Page.captureSnapshot", { format: "mhtml" })) as { data: string }
    const facts = await page.evaluate<PageText>(`(() => {
      const clean = (s) => (s || "").trim().replace(/\\s+/g, " ");
      return {
        title: document.title,
        description: document.querySelector('meta[name="description"]')?.content || "",
        headings: [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].slice(0, 250).map((h) => ({ level: +h.tagName[1], text: clean(h.textContent).slice(0, 200) })),
        body: (document.body ? document.body.innerText : "").slice(0, 200000),
      };
    })()`)
    return { html, mhtml, text: contentText(url, facts), shot }
  })
}

/** The page as it is now, for a download. Nothing is stored. */
export async function pageFile(url: string, format: "html" | "mhtml"): Promise<string> {
  return openPage(url, "desktop", async ({ page, context }) => {
    await settle(page)
    if (format === "html") return page.content()
    const cdp = await context.newCDPSession(page)
    return ((await cdp.send("Page.captureSnapshot", { format: "mhtml" })) as { data: string }).data
  })
}
