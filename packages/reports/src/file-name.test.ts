import { test } from "node:test"
import assert from "node:assert/strict"
import { reportFileName, siteTitle } from "./file-name.ts"

test("reports are named after the site, its address, the date and the time", () => {
  const now = new Date(2026, 11, 30, 9, 5)
  const name = (title: string | null) => reportFileName("https://www.oak.com/", [{ url: "https://www.oak.com/a", title: "A" }, { url: "https://www.oak.com", title }], now)
  assert.equal(name("Oak Hill Dental | Austin, TX: 24/7"), "Oak Hill Dental - Austin, TX- 24-7 (oak.com) December 30 2026 9-05 AM")
  assert.equal(reportFileName("https://oak.com/", [], new Date("2026-12-30T05:04:00Z"), "Asia/Manila"), "oak.com December 30 2026 1-04 PM")
  assert.equal(name(null), "oak.com December 30 2026 9-05 AM")
  assert.equal(name("x".repeat(200)), `${"x".repeat(80)} (oak.com) December 30 2026 9-05 AM`)
})

test("the site name comes from the home page, never from another page", () => {
  const page = (url: string, title: string) => ({ url, title })
  const posts = ["News", "Team", "Awards"].map((t) => page(`https://oak.com/${t}`, `${t} - Oak Dental`))
  assert.equal(siteTitle("http://www.oak.com/", [...posts, page("https://oak.com", "Oak Dental | Austin")]), "Oak Dental | Austin")
  assert.equal(siteTitle("https://oak.com/", posts), "Oak Dental")
  assert.equal(siteTitle("https://oak.com/", [page("https://oak.com/a", "A long article"), page("https://oak.com/b", "Another")]), "")
})
