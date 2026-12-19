import { test } from "node:test"
import assert from "node:assert/strict"
import { matchesSearch } from "./selection.ts"

test("matchesSearch looks at every field, case insensitive", () => {
  const row = { url: "https://Example.com", site: "example.com" }
  assert.equal(matchesSearch(row, "EXAMPLE", (r) => [r.url]), true)
  assert.equal(matchesSearch(row, "", (r) => [r.url]), true)
  assert.equal(matchesSearch(row, "other", (r) => [r.url, r.site, null]), false)
})

test("pdfDocument escapes report text", async () => {
  const { pdfDocument } = await import("./pdf-html.ts")
  const html = pdfDocument({ title: "<b>x</b>", sections: [{ heading: "A", rows: [["<script>"]] }] })
  assert.ok(html.includes("&lt;b&gt;x&lt;/b&gt;"))
  assert.ok(!html.includes("<script>"))
})
