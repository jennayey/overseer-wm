import { test } from "node:test"
import assert from "node:assert/strict"
import { seoPageChecks, seoSiteChecks, aiCrawlerReport } from "./seo.ts"
import { ogRows, ogFindings } from "./og.ts"
import { detectTrackers, addTrackers, emptyTracking, trackingFindings, detectPlatform } from "./tracking.ts"
import { altTextReview, axeFindings } from "./a11y.ts"
import { parseVisionAnswer, visionFindings, QA_CRITERIA } from "./vision.ts"
import { psiFindings } from "./psi.ts"

const page = (over: Partial<Parameters<typeof seoPageChecks>[0]> = {}) => ({
  url: "https://example.com/about",
  title: "About us | Example Dental",
  lang: "en",
  meta: { description: "Example Dental has cared for families in Springfield since 1990. Meet our team.", viewport: "width=device-width" },
  canonical: "https://www.example.com/about/",
  h1: [{ text: "About", selector: "h1" }],
  jsonLdTypes: ["Organization"],
  ...over,
})
const rules = (f: { rule: string }[]) => f.map((x) => x.rule).sort()

test("a good page has no SEO findings", () => {
  assert.deepEqual(rules(seoPageChecks(page())), [])
})

test("SEO page problems", () => {
  const f = seoPageChecks(page({ title: "Home", meta: {}, lang: "", canonical: "/other", h1: [], jsonLdTypes: [] }))
  assert.deepEqual(rules(f), ["seo-canonical-other", "seo-description-missing", "seo-h1-missing", "seo-lang-missing", "seo-schema-missing", "seo-title-generic", "seo-viewport-missing"])
  assert.equal(f.find((x) => x.rule === "seo-description-missing")?.severity, "critical")
})

test("robots, sitemap, llms and AI crawlers", () => {
  assert.deepEqual(rules(seoSiteChecks({ robotsTxt: null, sitemapFound: false, llmsFound: false })), ["seo-llms-missing", "seo-robots-missing", "seo-sitemap-missing"])
  const robots = "User-agent: *\nAllow: /\n\nUser-agent: GPTBot\nDisallow: /\n"
  assert.deepEqual(aiCrawlerReport(robots).blocked, ["GPTBot (blocked)"])
  assert.deepEqual(rules(seoSiteChecks({ robotsTxt: "User-agent: *\nDisallow: /", sitemapFound: true, llmsFound: true })), ["seo-robots-blocks-all"])
})

test("OG rows check values against the standards", () => {
  const meta = { "og:title": "x".repeat(70), "og:description": "Short and fine", "og:image": "/og.png", "twitter:card": "big" }
  const rows = ogRows(meta, "https://example.com/", null)
  const by = Object.fromEntries(rows.map((r) => [r.tag, r]))
  assert.equal(by["og:title"].status, "warn")
  assert.equal(by["og:description"].status, "pass")
  assert.equal(by["og:image"].status, "fail")
  assert.equal(by["og:url"].status, "missing")
  assert.equal(by["twitter:card"].status, "fail")
  assert.deepEqual(rules(ogFindings(rows)), ["og-missing", "og-weak"])

  const good = ogRows({ "og:title": "Acme", "og:description": "Acme makes things.", "og:image": "https://a.com/og.png", "og:url": "https://a.com/", "og:type": "website", "twitter:card": "summary_large_image" }, "https://a.com/", { width: 1200, height: 630 })
  assert.deepEqual(good.filter((r) => r.status !== "pass" && r.status !== "warn").map((r) => r.tag), [])
  assert.equal(good.find((r) => r.tag === "og:image")?.status, "pass")
  assert.equal(ogRows({ "og:image": "https://a.com/x.png" }, "https://a.com/", { width: 150, height: 150 }).find((r) => r.tag === "og:image")?.status, "fail")
})

test("tracking: GA4, GTM and Search Console", () => {
  const html = `<meta name="google-site-verification" content="abc"><script src="https://www.googletagmanager.com/gtag/js?id=G-ABC1234XYZ"></script><script>fbq('init', '123456789')</script>`
  const t = detectTrackers(html)
  assert.deepEqual(t.ga4, ["G-ABC1234XYZ"])
  assert.deepEqual(t.metaPixel, ["123456789"])
  assert.equal(t.gscMeta, true)
  assert.deepEqual(trackingFindings(addTrackers(emptyTracking(), t)), [])
  const none = trackingFindings(addTrackers(emptyTracking(), detectTrackers("<html></html>")))
  assert.deepEqual(rules(none), ["tracking-ga4-missing", "tracking-gsc-missing"])
  const gtm = trackingFindings(addTrackers(emptyTracking(), detectTrackers("GTM-ABCD12 google-site-verification")))
  assert.deepEqual(rules(gtm), ["tracking-ga4-via-gtm", "tracking-gsc-missing"])
})

test("platform detection", () => {
  assert.deepEqual(detectPlatform('<html data-wf-page="1"><img src="https://cdn.prod.website-files.com/a.png">', { Server: "cloudflare" }), { platforms: ["Webflow"], server: "cloudflare" })
})

test("alt text review and axe mapping", () => {
  const f = altTextReview([
    { src: "a.jpg", alt: "IMG_2041.jpg", selector: "img" },
    { src: "b.jpg", alt: "image", selector: "img" },
    { src: "c.jpg", alt: "Dr. Lee smiling with a patient", selector: "img" },
    { src: "d.jpg", alt: null, selector: "img" },
  ])
  assert.equal(f.length, 2)
  const ax = axeFindings([{ id: "image-alt", impact: "serious", help: "Images must have alternative text", description: "", helpUrl: "u", nodes: [{ target: ["img"], html: "<img>" }] }])
  assert.equal(ax[0].severity, "critical")
})

test("vision answers and PSI", () => {
  const r = parseVisionAnswer('```json\n{"layout": {"pass": false, "detail": "Hero text overlaps the image."}, "text": {"pass": true, "detail": ""}}\n```', QA_CRITERIA)
  assert.equal(r[0].pass, false)
  assert.equal(r[2].pass, null)
  assert.equal(visionFindings(r, "https://a.com").length, 1)
  assert.equal(psiFindings([{ strategy: "mobile", scores: { performance: 31, accessibility: 90, seo: 90 }, metrics: {} }], "https://a.com").length, 1)
  assert.equal(psiFindings([{ strategy: "mobile", scores: { performance: 80, accessibility: 90, seo: 90 }, metrics: {} }], "https://a.com").length, 0)
})
