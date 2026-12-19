import { readFile } from "node:fs/promises"
import path from "node:path"
import type { Finding, LinkRef, PageResult, StyleStats } from "@/lib/types"
import { isCrawlable, isSameSite, stripHash } from "@/lib/url"
import { getBrowser } from "@overseer/browser"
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
}

interface ClickCandidate {
  selector: string
  text: string
  kind: "link-no-href" | "link-empty-href" | "button"
  href?: string
  snippet: string
  acted?: boolean
}

interface AxeNode {
  target: string[]
  html: string
  failureSummary?: string
}
interface AxeViolation {
  id: string
  impact: "minor" | "moderate" | "serious" | "critical" | null
  help: string
  description: string
  helpUrl: string
  nodes: AxeNode[]
}

const ASSET_TYPES = new Set(["image", "stylesheet", "script", "font", "media"])

export async function scanPage(
  url: string,
  rootUrl: string,
  ignoreWords: string[],
  spellLists: SpellLists = DEFAULT_SPELL_LISTS,
): Promise<PageResult> {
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
  page.on("request", (req) => {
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
  try {
    const res = await page.goto(url, { waitUntil: "load", timeout: 25_000 })
    status = res?.status() ?? null
    finalUrl = page.url()
    await page.waitForLoadState("networkidle", { timeout: 5_000 }).catch(() => {})
  } catch (err) {
    await context.close().catch(() => {})
    const message = err instanceof Error ? err.message.split("\n")[0] : String(err)
    return emptyResult(url, status, `Page failed to load: ${message}`, started, [
      {
        rule: "page-load-failed",
        title: "Page failed to load",
        category: "errors",
        severity: "critical",
        message,
        page: url,
        fix: "Check that the URL is correct and the server is up.",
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

  seoChecks(collected, add)

  // Accessibility (axe-core)
  try {
    await page.addScriptTag({ content: await getAxeSource() })
    const violations = (await page.evaluate(`axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] },
      resultTypes: ["violations"],
    }).then(r => r.violations)`)) as AxeViolation[]
    for (const v of violations) {
      const severity =
        v.impact === "critical" ? "critical" : v.impact === "serious" ? "warning" : "info"
      for (const node of v.nodes.slice(0, 15)) {
        add({
          rule: `a11y-${v.id}`,
          title: v.help,
          category: "accessibility",
          severity,
          message: (node.failureSummary || v.description)
            .replace(/Fix (any|all) of the following:\s*/g, "")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 400),
          selector: node.target.join(" "),
          snippet: node.html.slice(0, 240),
          fix: `See ${v.helpUrl}`,
        })
      }
    }
  } catch (err) {
    console.error("axe failed", err)
  }

  // Typos
  try {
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
  }
}

function seoChecks(c: Collected, add: (f: Omit<Finding, "page">) => void) {
  const seo = (
    rule: string,
    title: string,
    message: string,
    severity: Finding["severity"],
    fix: string,
    selector?: string,
  ) => add({ rule, title, category: "seo", severity, message, fix, selector })

  if (!c.title.trim()) {
    seo("seo-title-missing", "Page title is missing", "The page has no <title>.", "critical", "Add a unique, descriptive <title>.")
  } else if (c.title.length > 60) {
    seo("seo-title-long", "Page title is too long", `Title is ${c.title.length} characters; search results cut it off around 60.`, "info", "Shorten the title to 60 characters or less.")
  }
  if (c.meta.description === null || !c.meta.description?.trim()) {
    seo("seo-description-missing", "Meta description is missing", "No <meta name=\"description\"> found.", "warning", "Add a 120 to 160 character summary of the page.")
  } else if (c.meta.description.length > 170) {
    seo("seo-description-long", "Meta description is too long", `Description is ${c.meta.description.length} characters.`, "info", "Keep it under about 160 characters.")
  }
  if (c.h1.length === 0) {
    seo("seo-h1-missing", "Page has no H1 heading", "No <h1> found on the page.", "warning", "Add one <h1> that describes the page.")
  } else if (c.h1.length > 1) {
    seo("seo-h1-multiple", "Page has more than one H1", `Found ${c.h1.length} <h1> headings: ${c.h1.map((h) => `"${h.text}"`).join(", ")}.`, "info", "Use one <h1> and turn the rest into <h2>.", c.h1[1]?.selector)
  }
  if (c.meta.viewport === null) {
    seo("seo-viewport-missing", "Mobile viewport tag is missing", "No <meta name=\"viewport\"> found, so phones will show the desktop layout zoomed out.", "warning", 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.')
  }
  if (c.meta.canonical === null) {
    seo("seo-canonical-missing", "Canonical URL is missing", "No <link rel=\"canonical\"> found.", "info", "Add a canonical link to avoid duplicate content in search.")
  }
  if (c.meta.ogTitle === null || c.meta.ogImage === null) {
    const missing = [c.meta.ogTitle === null && "og:title", c.meta.ogImage === null && "og:image"].filter(Boolean).join(" and ")
    seo("seo-og-missing", "Social sharing tags are missing", `Missing ${missing}, so shared links show no preview.`, "info", "Add Open Graph tags for title, description and image.")
  }
  if (c.meta.robots && /noindex/i.test(c.meta.robots)) {
    seo("seo-noindex", "Page is hidden from search engines", `robots meta is "${c.meta.robots}".`, "warning", "Remove noindex if this page should appear in search.")
  }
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
