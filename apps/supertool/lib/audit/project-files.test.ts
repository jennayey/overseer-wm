import { test } from "node:test"
import assert from "node:assert/strict"
import { contentText, pageNames, projectName, siteStructure, siteTitle } from "./project-files.ts"
import type { AuditData } from "./types.ts"

test("page file names match the original and never clash", () => {
  const n = [...pageNames(["https://a.com/", "https://a.com/about/team/", "https://a.com/about_team", "https://a.com/?p=2"]).values()]
  assert.deepEqual(n, ["a.com__home", "a.com__about_team", "a.com__about_team-2", "a.com__home-2"])
})

test("content and structure text", () => {
  assert.match(contentText("https://a.com/", { title: "A", description: "", headings: [{ level: 2, text: "Hi" }], body: "Body" }), /Title: A\n[^]*\n {2}## Hi\n[^]*Body\n$/)
  const a = { host: "a.com", results: [{ url: "https://a.com/b/c", title: "C", status: 200 }, { url: "https://a.com/", title: null, status: 200 }] } as AuditData
  assert.equal(siteStructure(a), "a.com\n/\n    /b/c   (C)\n")
})

test("the zip is named after the site, its address and the time", () => {
  const now = new Date(2026, 11, 30, 9, 5)
  const name = (title: string | null) => projectName({ url: "https://www.oak.com/", audit: { results: [{ url: "https://www.oak.com/a", title: "A", status: 200 }, { url: "https://www.oak.com", title, status: 200 }] } as AuditData }, now)
  assert.equal(name("Oak Hill Dental | Austin, TX: 24/7"), "Oak Hill Dental - Austin, TX- 24-7 (oak.com) 2026-12-30 09-05")
  assert.equal(name(null), "oak.com 2026-12-30 09-05")
  assert.equal(name("x".repeat(200)), `${"x".repeat(80)} (oak.com) 2026-12-30 09-05`)
})

test("the site name comes from the home page, never from another page", () => {
  const page = (url: string, title: string) => ({ url, title })
  const posts = ["News", "Team", "Awards"].map((t) => page(`https://oak.com/${t}`, `${t} - Oak Dental`))
  assert.equal(siteTitle("http://www.oak.com/", [...posts, page("https://oak.com", "Oak Dental | Austin")]), "Oak Dental | Austin")
  assert.equal(siteTitle("https://oak.com/", posts), "Oak Dental")
  assert.equal(siteTitle("https://oak.com/", [page("https://oak.com/a", "A long article"), page("https://oak.com/b", "Another")]), "")
})
