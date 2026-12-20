import { readFile } from "node:fs/promises"
import path from "node:path"
import type { Finding, LinkRef, PageResult, StyleStats } from "@/lib/types"
import { getBrowser } from "@overseer/browser"
import { detectBlockedSite, explainNavigationError } from "@overseer/browser/blocked"
import type { PageMeta } from "@overseer/checks"
import { AXE_RUN, altTextReview, axeFindings, type AxeViolation, type ImageInfo } from "@overseer/checks/a11y"
import { ogFindings, ogRows, type OgImageSize } from "@overseer/checks/og"
import { seoPageChecks } from "@overseer/checks/seo"
import { detectPlatform, detectTrackers } from "@overseer/checks/tracking"
import { isCrawlable, isSameSite, stripHash } from "@overseer/crawl/links"
import { CLICK_TEST_SCRIPT, COLLECT_SCRIPT } from "./inpage"
import { DEFAULT_SPELL_LISTS, type SpellLists } from "@/lib/spell-settings"
import { findTypos } from "./spell"

let axeSource: Promise<string> | null = null
function getAxeSource() {
  if (!axeSource) {
    axeSource = readFile(path.join(process.cwd(), "node_modules/axe-core/axe.min.js"), "utf8")
  }
  return axeSource
}

interface Collected {
  title: string
  lang: string
  meta: Record<string, string | null>
  h1: { text: string; selector: string }[]
  links: LinkRef[]
  deadLinks: {
    selector: string
    text: string
    href: string
    reason: "invalid" | "missing-anchor"
    target?: string
    snippet: string
  }[]
  clickCandidates: ClickCandidate[]
  brokenImages: { selector: string; url: string; snippet: string }[]
  fragmentLinks: LinkRef[]
  anchorIds: string[]
  text: string
  styles: StyleStats
  allMeta: Record<string, string>
  jsonLdTypes: string[]
  images: ImageInfo[]
}

interface ClickCandidate {
  selector: string
  text: string
  kind: "link-no-href" | "link-empty-href" | "button"
  href?: string
  snippet: string
  acted?: boolean
}

const ASSET_TYPES = new Set(["image", "stylesheet", "script", "font", "media"])

export async function scanPage(
  url: string,
  rootUrl: string,
  ignoreWords: string[],
  spellLists: SpellLists = DEFAULT_SPELL_LISTS,
  disabled: string[] = [],
): Promise<PageResult> {
  const on = (group: string) => !disabled.includes(group)
  const started = Date.now()
  const findings: Finding[] = []
  const add = (f: Omit<Finding, "page">) => findings.push({ ...f, page: url })

  const browser = await getBrowser()
  const context = await browser.newContext({
    viewport: { width: 1366, height: 900 },
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36 SeekrWM/0.1",
    ignoreHTTPSErrors: false,
  })
  const page = await context.newPage()

  const consoleErrors: string[] = []
  const pageErrors: string[] = []
  const failedAssets: { url: string; status: number | null; type: string; reason?: string }[] = []
  const mixed = new Set<string>()
  const isHttps = url.startsWith("https:")

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text().slice(0, 300))
  })
  page.on("pageerror", (err) => pageErrors.push(String(err.message || err).slice(0, 300)))
  const requested: string[] = []
  page.on("request", (req) => {
    if (requested.length < 500) requested.push(req.url())
    if (isHttps && req.url().startsWith("http:")) mixed.add(req.url())
  })
  page.on("response", (res) => {
    const type = res.request().resourceType()
    if (ASSET_TYPES.has(type) && res.status() >= 400) {
      failedAssets.push({ url: res.url(), status: res.status(), type })
    }
  })
  page.on("requestfailed", (req) => {
    const type = req.resourceType()
    const reason = req.failure()?.errorText ?? "failed"
    if (ASSET_TYPES.has(type) && !/ERR_ABORTED|ERR_BLOCKED_BY_CLIENT/.test(reason)) {
      failedAssets.push({ url: req.url(), status: null, type, reason })
    }
  })

  let status: number | null = null
  let finalUrl = url
  let headers: Record<string, string> = {}
  try {
    const res = await page.goto(url, { waitUntil: "load", timeout: 25_000 })
    status = res?.status() ?? null
    headers = res?.headers() ?? {}
    finalUrl = page.url()
    await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {})
  } catch (err) {
    await context.close().catch(() => {})
    const message = err instanceof Error ? err.message.split("\n")[0] : String(err)
    const plain = explainNavigationError(message)
    return emptyResult(url, status, `Page failed to load: ${message}`, started, [
      {
        rule: "page-load-failed",
        title: "Page failed to load",
        category: "errors",
        severity: "critical",
        message: plain ? `${plain} (${message})` : message,
        page: url,
        fix: "Check that the URL is correct and the server is up.",
      },
    ])
  }

  // A bot challenge page would fill the report with false issues, so stop and say so.
  const html = await page.content().catch(() => "")
  const blocked = detectBlockedSite(html)
  if (blocked) {
    await context.close().catch(() => {})
    return emptyResult(url, status, `${blocked.label}: ${blocked.detail}`, started, [
      {
        rule: "site-blocked",
        title: "The site blocked the scanner",
        category: "errors",
        severity: "critical",
        message: `${blocked.label}. ${blocked.detail}`,
        page: url,
        fix: "Allow the scanner in the site's firewall or bot protection settings, or scan a staging copy.",
      },
    ])
  }

  if (status && status >= 400) {
    add({
      rule: "page-http-error",
      title: "Page returns an error status",
      category: "links",
      severity: "critical",
      message: `The page responded with HTTP ${status}.`,
      fix: "Fix or redirect this URL, and update links that point to it.",
    })
  }

  const collected = (await page.evaluate(COLLECT_SCRIPT)) as Collected

  // Dead links and buttons: click each candidate and see if anything happens.
  let clicked: ClickCandidate[] = []
  if (collected.clickCandidates.length) {
    clicked = (await page
      .evaluate(`(${CLICK_TEST_SCRIPT})(${JSON.stringify(collected.clickCandidates)})`)
      .catch(() => collected.clickCandidates.map((c) => ({ ...c, acted: true })))) as ClickCandidate[]
  }
  for (const c of clicked) {
    if (c.acted) continue
    const name = c.text ? `"${c.text}"` : "(no text)"
    if (c.kind === "button") {
      add({
        rule: "dead-button",
        title: "Button does nothing when clicked",
        category: "links",
        severity: "warning",
        message: `Clicking button ${name} changed nothing on the page, made no request and didn't navigate.`,
        selector: c.selector,
        snippet: c.snippet,
        fix: "Wire the button to an action, wrap it in a link, or remove it.",
      })
    } else {
      add({
        rule: c.kind === "link-no-href" ? "link-no-href" : "link-empty-href",
        title: c.kind === "link-no-href" ? "Link has no destination" : "Link goes nowhere",
        category: "links",
        severity: "critical",
        message:
          c.kind === "link-no-href"
            ? `Link ${name} has no href and clicking it does nothing.`
            : `Link ${name} uses href="${c.href ?? ""}" and clicking it does nothing.`,
        selector: c.selector,
        snippet: c.snippet,
        fix: "Point the link at a real URL, or use a button with a click handler.",
      })
    }
  }

  for (const d of collected.deadLinks) {
    if (d.reason === "missing-anchor") {
      add({
        rule: "broken-anchor",
        title: "Anchor link target is missing",
        category: "links",
        severity: "warning",
        message: `Link "${d.text || d.href}" jumps to #${d.target}, but no element on this page has that id.`,
        selector: d.selector,
        snippet: d.snippet,
        fix: `Add id="${d.target}" to the target section, or fix the link.`,
      })
    } else {
      add({
        rule: "invalid-href",
        title: "Link URL is malformed",
        category: "links",
        severity: "critical",
        message: `Link "${d.text}" has an invalid href: ${d.href}`,
        selector: d.selector,
        snippet: d.snippet,
        fix: "Correct the URL.",
      })
    }
  }

  // Broken images and other assets
  const seenAssets = new Set<string>()
  for (const img of collected.brokenImages) {
    seenAssets.add(img.url)
    add({
      rule: "broken-image",
      title: "Image fails to load",
      category: "links",
      severity: "critical",
      message: `Image ${img.url} did not load.`,
      selector: img.selector,
      snippet: img.snippet,
      fix: "Fix the image path or upload the missing file.",
    })
  }
  for (const a of failedAssets) {
    if (seenAssets.has(a.url)) continue
    seenAssets.add(a.url)
    add({
      rule: "broken-asset",
      title: "File fails to load",
      category: "links",
      severity: a.type === "image" ? "warning" : "critical",
      message: `${a.type} ${a.url} ${a.status ? `returned HTTP ${a.status}` : `failed (${a.reason})`}.`,
      fix: "Fix the path or remove the reference.",
    })
  }

  // Console errors and mixed content
  for (const e of dedupe(pageErrors).slice(0, 10)) {
    add({
      rule: "js-error",
      title: "JavaScript error",
      category: "errors",
      severity: "critical",
      message: e,
      fix: "Open the browser console on this page to trace the error.",
    })
  }
  for (const e of dedupe(consoleErrors).slice(0, 10)) {
    add({
      rule: "console-error",
      title: "Console error",
      category: "errors",
      severity: "warning",
      message: e,
    })
  }
  for (const m of Array.from(mixed).slice(0, 10)) {
    add({
      rule: "mixed-content",
      title: "Insecure http resource on an https page",
      category: "errors",
      severity: "warning",
      message: `Loads ${m} over plain http.`,
      fix: "Switch the resource URL to https.",
    })
  }

  // Shared checks: deep SEO, social sharing tags, tracking, platform
  const pageMeta: PageMeta = {
    url: finalUrl,
    title: collected.title,
    lang: collected.lang,
    meta: collected.allMeta,
    canonical: collected.meta.canonical,
    h1: collected.h1,
    jsonLdTypes: collected.jsonLdTypes,
  }
  for (const f of seoPageChecks(pageMeta)) add(f)
  const ogImage = collected.allMeta["og:image"]
  const ogImageSize = ogImage ? await measureImage(page, ogImage, finalUrl) : null
  const og = ogRows(collected.allMeta, finalUrl, ogImageSize)
  for (const f of ogFindings(og)) add(f)
  const trackers = detectTrackers(`${html}\n${requested.join("\n")}`)
  const platform = detectPlatform(`${html}\n${requested.join("\n")}`, headers)

  // Accessibility (axe-core) and the alt text review
  if (on("accessibility")) {
    try {
      await page.addScriptTag({ content: await getAxeSource() })
      const violations = (await page.evaluate(AXE_RUN)) as AxeViolation[]
      for (const f of axeFindings(violations)) add(f)
    } catch (err) {
      console.error("axe failed", err)
    }
  }
  if (on("alt-text")) for (const f of altTextReview(collected.images)) add(f)

  // Typos
  if (on("spelling")) try {
    const typos = await findTypos(collected.text, ignoreWords, spellLists)
    for (const t of typos.slice(0, 60)) {
      if (t.kind === "case") {
        add({
          rule: "typo-case",
          title: "Odd capitalization",
          category: "content",
          severity: "warning",
          message: `"${t.word}", did you mean "${t.suggestions[0]}"?`,
          word: t.word,
          snippet: t.context,
          fix: "Fix the capitalization, or click Ignore word if it is written this way on purpose.",
        })
        continue
      }
      const capitalized = /^[A-Z]/.test(t.word)
      add({
        rule: "typo",
        title: capitalized ? "Possible typo or unknown name" : "Possible typo",
        category: "content",
        severity: capitalized ? "info" : "warning",
        // Keep the message the same on every page so one word becomes one issue across the site.
        message: `"${t.word}"${t.suggestions.length ? `, did you mean ${t.suggestions.map((s) => `"${s}"`).join(", ")}?` : ""}`,
        word: t.word,
        snippet: t.context,
        fix: "Fix the spelling, or click Ignore word if it is a name or a term your team uses.",
      })
    }
  } catch (err) {
    console.error("spell check failed", err)
  }

  let screenshot: string | undefined
  try {
    const buf = await page.screenshot({ type: "jpeg", quality: 55 })
    screenshot = `data:image/jpeg;base64,${buf.toString("base64")}`
  } catch {}

  await context.close().catch(() => {})

  const internalLinks = new Set<string>()
  for (const l of collected.links) {
    if (isSameSite(l.url, rootUrl) && isCrawlable(l.url)) internalLinks.add(stripHash(l.url))
  }

  return {
    url,
    finalUrl,
    status,
    title: collected.title,
    findings,
    internalLinks: Array.from(internalLinks),
    links: collected.links.map((l) => ({ ...l, url: stripHash(l.url) })),
    fragmentLinks: collected.fragmentLinks,
    anchorIds: collected.anchorIds,
    styles: collected.styles,
    screenshot,
    durationMs: Date.now() - started,
    seo: { og, trackers, platform, jsonLdTypes: collected.jsonLdTypes },
  }
}

/** Loads an image in the page to read its real size (for the og:image check). */
async function measureImage(page: import("playwright-core").Page, src: string, base: string): Promise<OgImageSize | null> {
  let abs: string
  try {
    abs = new URL(src, base).href
  } catch {
    return null
  }
  return page
    .evaluate(
      (u) =>
        new Promise<{ width: number; height: number } | null>((resolve) => {
          const img = new Image()
          const t = setTimeout(() => resolve(null), 6000)
          img.onload = () => {
            clearTimeout(t)
            resolve({ width: img.naturalWidth, height: img.naturalHeight })
          }
          img.onerror = () => {
            clearTimeout(t)
            resolve(null)
          }
          img.src = u
        }),
      abs,
    )
    .catch(() => null)
}

function dedupe(list: string[]) {
  return Array.from(new Set(list))
}

function emptyResult(
  url: string,
  status: number | null,
  error: string,
  started: number,
  findings: Finding[],
): PageResult {
  return {
    url,
    finalUrl: url,
    status,
    title: "",
    findings,
    internalLinks: [],
    links: [],
    fragmentLinks: [],
    anchorIds: [],
    styles: { elements: 0, colors: {}, backgrounds: {}, fonts: {}, fontSizes: {}, spacing: {} },
    durationMs: Date.now() - started,
    error,
  }
}
