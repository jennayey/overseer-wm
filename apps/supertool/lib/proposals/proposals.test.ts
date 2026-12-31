import { test } from "node:test"
import assert from "node:assert/strict"
import { applyEdit } from "@overseer/supertool-kit/proposals/edit.ts"
import { cleanSavedProposal, guessClientName, newProposalData } from "@overseer/supertool-kit/proposals/defaults.ts"
import { buildPrompt, fieldsFromAnswer, sectionsToWrite } from "./generate.ts"
import { blankCase, newCase, onlyOwnParts } from "@overseer/supertool-kit/proposals/render-case.ts"
import { renderProposal } from "@overseer/supertool-kit/proposals/render.ts"
import { cleanTheme, themeStyle } from "@overseer/supertool-kit/proposals/theme.ts"
import type { ProposalSite, ProposalType } from "@overseer/supertool-kit/proposals/types.ts"

const site: ProposalSite = {
  url: "https://www.oak-hill.com",
  audit_data: { platform: ["WordPress"], schemaAgg: { Dentist: 2 }, tracking: { ads: { "AW-1": 1 }, metaPixel: {} } },
  checklist_data: { codeChecks: { onlineBooking: { label: "Online booking", pass: false, detail: "None" }, socialLinks: { pass: true, platforms: ["facebook", "instagram", "youtube"] } } },
  pagespeed_data: { mobile: { scores: { performance: 41, seo: 90 }, metrics: { largestContentfulPaint: "7.7 s", totalBlockingTime: "1,200 ms" } }, desktop: null },
}

test("the summary cards use what the audit found", () => {
  const data = newProposalData("audit", { site })
  const html = renderProposal("audit", data, { site }).pages.join("")
  assert.match(html, /Structured data found: Dentist/)
  assert.doesNotMatch(html, /Zero structured data/)
  assert.match(html, /Google Ads tag found/)
  assert.match(html, /Phone only/)
  assert.match(html, /7\.7s/)
  const none = renderProposal("audit", data, { site: { ...site, audit_data: { schemaAgg: {}, tracking: {} } } }).pages.join("")
  assert.match(none, /Zero structured data/)
})

test("text from people and AI is escaped in every type", () => {
  const evil = '<img src=x onerror="alert(1)">'
  for (const type of ["audit", "website", "ads"] as ProposalType[]) {
    const data = newProposalData(type, { site })
    const cs = { ...blankCase("website"), id: "c1", name: evil, description: evil, testimonial: evil, metrics: [{ label: evil, value: evil, change: evil, from: evil }] }
    data.fields.caseStudies = { c1: cs }
    data.selectedCases = ["c1"]
    data.sections.organicCaseStudy = true
    for (const s of Object.keys(data.sections)) data.sections[s] = true
    const keys = ["clientName", "businessName", "clientLocation", "preparedBy", "proposalDate", "execHeading", "execParagraphs", "smCards", "smNarrative", "seoServices", "adsServices", "crmFeatures", "crmCallout", "crmCalloutLabel", "investmentItems", "investmentIntro", "nextSteps", "seoFindings", "seoTableRows", "socialAuditStats", "socialAuditTable", "introParagraphs", "contentsItems", "benefitsList", "contactEmail", "orgCsTitle", "orgCsStat1Value", "p2Title", "benchmarkRows", "usPerfRows", "shot1Label", "mobileMetricVal_lcp"]
    for (const k of keys) data.fields[k] = evil
    data.fields.webFindings = [{ title: evil, description: evil }]
    const html = renderProposal(type, data, { site, partner: { id: "p", name: evil, logoImageId: null, theme: { accent: "red;}" } as never } }).pages.join("")
    assert.doesNotMatch(html, /<img src=x/, type)
    assert.doesNotMatch(html, /red;\}/, type)
  }
})

test("no page says undefined or uses an em dash", () => {
  for (const type of ["audit", "website", "ads"] as ProposalType[]) {
    const html = renderProposal(type, newProposalData(type, { site: null }), {}).pages.join("")
    assert.doesNotMatch(html, /undefined|\[object|NaN|\u2014/, type)
  }
})

test("edits go back into the right place", () => {
  assert.equal(applyEdit({ smCards: "A|1\nB|2" }, {}, { editField: "smCards", editType: "cell", editRow: "1", editCol: "1" }, "two | 2").smCards, "A|1\nB | two 2")
  assert.equal(applyEdit({ p: "one\n\ntwo" }, {}, { editField: "p", editType: "paragraph", editIndex: "1" }, "TWO").p, "one\n\nTWO")
  assert.equal(applyEdit({ p: "Fast - loads" }, {}, { editField: "p", editType: "part", editIndex: "0", editPart: "body" }, "is quick").p, "Fast - is quick")
  // Changing one line of default text keeps the rest of it.
  assert.equal(applyEdit({}, { steps: "a\nb" }, { editField: "steps", editType: "listitem", editIndex: "0" }, "A").steps, "A\nb")
  const priced = applyEdit({}, { pricingItems: '[{"service":"Design","price":"$1"}]' }, { editField: "pricingItems", editType: "json", editIndex: "0", editPart: "price" }, "$2")
  assert.deepEqual(JSON.parse(priced.pricingItems), [{ service: "Design", price: "$2" }])
  const before = { caseStudies: { c1: { stats: [{ value: "1" }] } } }
  assert.equal(applyEdit(before, {}, { editType: "case", caseId: "c1", casePath: "stats.0.value" }, "9").caseStudies.c1.stats[0].value, "9")
  assert.equal(before.caseStudies.c1.stats[0].value, "1")
  applyEdit(before, {}, { editType: "case", caseId: "c1", casePath: "__proto__.polluted" }, "x")
  assert.equal(({} as Record<string, unknown>).polluted, undefined)
})

test("saved proposals from older versions are repaired", () => {
  const p = cleanSavedProposal({ version: 1, sections: {}, partnerId: null, selectedCases: [], mockupUrl: "m1", fields: { adsServices: "Search|A|b\nRetargeting Campaigns|C|d", mobileMetricVal_lcp: "7.7ss" } })
  assert.equal(p.fields.adsServices, "Search|A|b")
  assert.equal(p.fields.mobileMetricVal_lcp, "7.7s")
  assert.equal(p.mockupUrl2, "m1")
})

test("AI answers become fields", () => {
  assert.deepEqual(fieldsFromAnswer("seo", { services: [{ label: "LOCAL SEO", title: "A | b", desc: "c\u2014d" }], how_it_helps: ["x", "y"] }), { seoServices: "LOCAL SEO|A b|c, d", seoHowItHelps: "x\n\ny" })
  assert.equal(fieldsFromAnswer("paidAds", { adsServices: [{ label: "Remarketing" }, { label: "Search", desc: "d" }] }).adsServices, "Search|Search|d")
  assert.throws(() => fieldsFromAnswer("crm", {}))
  assert.match(buildPrompt("seo", { clientName: "X", site }), /Dentist/)
  assert.deepEqual(sectionsToWrite("audit", { seo: true }, {}), ["executiveSummary", "seo", "socialAudit"])
})

test("names and themes", () => {
  assert.equal(guessClientName("https://www.oak-hill.com"), "Oak Hill")
  assert.deepEqual(cleanTheme({ accent: "#05F", tint: "#fffff0", x: "#111111", dark: "url(x)" }), { accent: "#0055ff" })
  assert.equal(themeStyle({ theme: { accent: "#05f" } }), "--rpt-accent:#0055ff;")
})

test("a new case study saves only the parts of the category that was picked", () => {
  for (const type of ["website", "organic", "ads"] as const) assert.deepEqual(onlyOwnParts({ ...newCase(), type }), blankCase(type))
  const filled = { ...newCase(), type: "organic" as const, name: "Example", testimonial: "Great", description: "Posts", beforeImage: "pic", contentImage1: "pic2" }
  assert.deepEqual(onlyOwnParts(filled), { ...blankCase("organic"), name: "Example", testimonial: "Great", description: "Posts", contentImage1: "pic2" })
})
