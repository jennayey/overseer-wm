import { test } from "node:test"
import assert from "node:assert/strict"
import { contentText, pageNames, siteStructure } from "./project-files.ts"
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
