import { test } from "node:test"
import assert from "node:assert/strict"
import { plainFinding, plainStatus, plainWords } from "@overseer/checks/plain"
import { plainChecks, plainWhere } from "./plain.ts"
import type { AuditData, GroupedFinding } from "./types.ts"

test("each check shows once, with computer and phone together", () => {
  const r = plainChecks({
    codeChecks: { ssl: { label: "SSL Certificate", pass: true, detail: "Site uses HTTPS" }, copyrightYear: { label: "Copyright Year", pass: false, detail: "Copyright shows 2021, which is outdated" } },
    geminiDesktop: { ctaVisibility: { pass: true, detail: "Good" }, mobileExperience: { pass: null, detail: "N/A" }, case_results: { pass: null, detail: "Blank" } },
    geminiMobile: { ctaVisibility: { pass: false, detail: "No CTA button above the fold." }, mobileExperience: { pass: true, detail: "Fine" } },
  })
  assert.deepEqual(r.fix.map(([name, found]) => [name, found]), [["Up-to-date copyright year", "The page still shows 2021."], ["Clear button to book or call", "On a phone: No button before scrolling."]])
  assert.deepEqual(r.good, ["Secure connection", "Easy to use on a phone"])
  assert.deepEqual(r.unsure, [["Case results", "Blank"]])
})

test("plain words for findings, places and page results", () => {
  const f = (rule: string, pages: string[]): GroupedFinding => ({ rule, title: "Elements must x", category: "seo", severity: "warning", message: "", count: 1, pages })
  const a = { pageCount: 5 } as AuditData
  assert.equal(plainFinding(f("seo-h1-missing", []))[0], "The page has no main heading")
  assert.match(plainFinding(f("a11y-unknown", []))[1], /web developer/)
  assert.equal(plainWhere(f("x", ["https://a.com/", "https://a.com/b", "https://a.com/c", "https://a.com/d"]), a), "Home page\n/b\n/c\nand 1 more")
  assert.equal(plainWhere(f("x", ["1", "2", "3", "4", "5"].map((n) => `https://a.com/${n}`)), a), "All 5 pages")
  assert.deepEqual([200, 404, 403, 500, null].map((status) => plainStatus({ status })), ["Works", "Not found", "Blocked", "Error", "Not known"])
  assert.equal(plainWords("Clear CTAs in the hero section"), "Clear buttons in the top section")
})
