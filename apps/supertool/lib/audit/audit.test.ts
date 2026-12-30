import { test } from "node:test"
import assert from "node:assert/strict"
import { codeChecks, socialCheck, socialProfiles } from "./business.ts"
import { CODE_CHECK_IDS, cleanChecklist, DEFAULT_CHECKLIST, mergeChecklist } from "@overseer/supertool-kit/checklist.ts"
import { applyChecks, cleanCustom, customNote, hiddenByModules, realChanges } from "./custom.ts"
import { buildAudit, buildChecklist, groupFindings, teamPhotoVerdict } from "./merge.ts"
import { pickPages, teamPages } from "./pages.ts"
import { computeScores, SCORE_CATEGORIES, tierOf } from "./scoring.ts"
import type { PageScan, PageSeo } from "./types.ts"

const seo = (o: Partial<PageSeo> = {}): PageSeo => ({ title: "Oak Hill Dental in Austin, TX", description: "Family dentistry in Austin, TX with same day visits and online booking.", canonical: "", robots: "", ogTitle: "", ogImage: "", h1Count: 1, lang: "en", jsonLdTypes: ["Dentist"], ...o })
const now = new Date("2026-12-29")
const run = (html: string, s = seo(), requested: string[] = []) => codeChecks({ url: "https://a.com", html, requested, seo: s, now })

test("code checks on a good page", () => {
  const c = run(`<footer>&copy; 2015-2026 <a href="/privacy">Privacy Policy</a></footer><form><input name="email"></form><a href="https://calendly.com/x">Go</a><h2>Testimonials</h2><img src=a alt="Team">`)
  assert.deepEqual(Object.keys(c).filter((k) => k !== "socialLinks").sort(), CODE_CHECK_IDS.filter((k) => k !== "socialLinks").sort())
  for (const [k, v] of Object.entries(c)) assert.equal(v.pass, true, `${k}: ${v.detail}`)
})

test("words inside scripts and other words do not count", () => {
  const c = run(`<script>var a="book your online thing";var reviews=1</script><p>Operating since May 3, 2019. We were created with care.</p><form><input type="search" name="q"></form>`, seo({ title: "Home", description: "", lang: "", jsonLdTypes: [] }))
  for (const k of ["onlineBooking", "reviewsOnSite", "contactForm", "privacyPolicy", "metaQuality", "accessibility", "schemaMarkup", "outdatedContent"]) assert.equal(c[k].pass, false, k)
  assert.equal(c.copyrightYear.pass, null)
})

test("social profiles, not share buttons", () => {
  const p = socialProfiles(`<a href="https://www.facebook.com/sharer.php?u=x">s</a><a href="https://facebook.com/bright">f</a><a href="https://instagram.com/">i</a>{"sameAs":["https://www.tiktok.com/@b"]}`)
  assert.deepEqual(Object.keys(p), ["facebook", "tiktok"])
  assert.equal(socialCheck([{ profiles: {}, blocked: true }]).pass, null)
  assert.equal(socialCheck([{ profiles: {}, blocked: false }]).pass, false)
})

test("page picking puts contact and team pages first", () => {
  assert.deepEqual(pickPages("https://a.com/", ["https://a.com/blog/x/y", "https://www.a.com/", "https://a.com/services", "https://a.com/our-team", "https://a.com/contact/", "https://b.com/z", "https://a.com/f.pdf"], 4), ["https://a.com/contact/", "https://a.com/our-team", "https://a.com/services"])
  assert.deepEqual(teamPages(["https://a.com/about", "https://a.com/blog/team", "https://a.com/meet-the-team"]), ["https://a.com/meet-the-team", "https://a.com/about"])
})

test("industry items are added to the shared checklist, not swapped in", () => {
  const own = cleanChecklist([{ id: "sermons", label: "Sermons", type: "gemini", instruction: "Look" }, { id: "ssl", label: "Secure", type: "code", enabled: false }, { id: "bad id", label: "x", type: "code" }])
  const all = mergeChecklist(DEFAULT_CHECKLIST, own)
  assert.equal(all.length, DEFAULT_CHECKLIST.length + 1)
  assert.equal(all.find((i) => i.id === "ssl")!.enabled, false)
  assert.equal(all.at(-1)!.text, "Look")
})

const page = (o: Partial<PageScan>): PageScan => ({ url: "https://a.com/", finalUrl: "https://a.com/", title: "A", status: 200, findings: [], checks: run("<p>x</p>"), seo: seo(), social: { profiles: {}, blocked: false }, images: 0, missingAlt: 0, trackers: { gtm: [], ga4: [], ua: [], ads: [], metaPixel: [], gscMeta: false }, ...o })

test("audit merge", () => {
  const f = { rule: "r", title: "R", category: "seo" as const, severity: "warning" as const, message: "m" }
  const pages = [page({ findings: [f, f] }), page({ url: "https://a.com/contact", findings: [f], checks: run('<form><textarea></textarea></form><a href="https://calendly.com/a">x</a>') }), page({ url: "https://a.com/bad", error: "timeout", status: null })]
  const g = groupFindings(pages)
  assert.deepEqual([g.length, g[0].count, g[0].pages.length], [1, 3, 2])
  const audit = buildAudit({ url: "https://a.com/", pages, site: null, notes: [] })
  assert.deepEqual(audit.schemaAgg, { Dentist: 2 })
  assert.equal(audit.seoSummary.errors, 1)
  const list = buildChecklist({ pages, speed: null, items: DEFAULT_CHECKLIST, desktop: null, mobile: null })
  assert.equal(list.codeChecks.onlineBooking.pass, true)
  assert.equal(list.codeChecks.socialLinks.pass, false)
  assert.equal(buildChecklist({ pages, speed: null, items: [], desktop: null, mobile: null }).codeChecks.ssl, undefined)
})

test("score is out of 20", () => {
  assert.equal(SCORE_CATEGORIES.reduce((n, c) => n + c.max, 0), 20)
  const yes = { pass: true, detail: "Google reviews" }
  const all = { codeChecks: Object.fromEntries(CODE_CHECK_IDS.map((id) => [id, yes])), geminiDesktop: { ctaVisibility: yes, trustSignals: yes, designQuality: yes, teamPhotos: yes }, geminiMobile: { mobileExperience: yes, ctaVisibility: yes } }
  const speed = { mobile: { scores: { performance: 95, accessibility: 100, seo: 100 }, metrics: {} }, desktop: null }
  assert.equal(computeScores(all, speed).total, 20)
  assert.equal(computeScores({ codeChecks: {}, geminiDesktop: null, geminiMobile: null }, null).total, 1)
  assert.deepEqual([tierOf(15).tier, tierOf(11).tier, tierOf(10).tier], ["healthy", "leaking", "critical"])
})

test("team photos", () => {
  assert.equal(teamPhotoVerdict([{ url: "a", pass: false, detail: "" }], false)!.pass, null)
  assert.equal(teamPhotoVerdict([{ url: "a", pass: false, detail: "" }, { url: "b", pass: true, detail: "x" }], true)!.pass, true)
})

test("custom scan", () => {
  const custom = cleanCustom({ off: ["seo", "pagespeed", "nope"], checks: { ssl: false, contactForm: true, bad: "x" } })
  assert.deepEqual(custom, { off: ["pagespeed", "seo"], checks: { ssl: false, contactForm: true } })
  assert.deepEqual(cleanCustom(undefined), { off: [], checks: {} })
  assert.deepEqual(realChanges(DEFAULT_CHECKLIST, custom.checks), { ssl: false })
  assert.equal(applyChecks(DEFAULT_CHECKLIST, custom.checks).find((i) => i.id === "ssl")!.enabled, false)
  assert.equal(customNote(DEFAULT_CHECKLIST, custom), "Custom scan. Turned off: PageSpeed, SEO findings, SSL Certificate. The score can differ from a full scan.")
  assert.equal(customNote(DEFAULT_CHECKLIST, { off: [], checks: { contactForm: true } }), null)
  assert.equal(hiddenByModules("a11y-image-alt", ["accessibility"]), true)
  assert.equal(hiddenByModules("a11y-image-alt", ["seo"]), false)

  const f = { rule: "seo-title-long", title: "T", category: "seo" as const, severity: "warning" as const, message: "m" }
  const build = (off: string[]) => buildAudit({ url: "https://a.com/", pages: [page({ findings: [f] })], site: null, notes: [], off }).findings!.map((x) => x.rule)
  assert.ok(build([]).includes("seo-title-long") && build([]).includes("tracking-ga4-missing"))
  assert.ok(!build(["seo"]).includes("seo-title-long"))
  assert.ok(!build(["tracking"]).some((r) => r.startsWith("tracking-")))
})
