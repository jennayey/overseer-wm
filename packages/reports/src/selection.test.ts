import { test } from "node:test"
import assert from "node:assert/strict"
import { matchesSearch } from "./selection.ts"

test("matchesSearch looks at every field, case insensitive", () => {
  const row = { url: "https://Example.com", site: "example.com" }
  assert.equal(matchesSearch(row, "EXAMPLE", (r) => [r.url]), true)
  assert.equal(matchesSearch(row, "", (r) => [r.url]), true)
  assert.equal(matchesSearch(row, "other", (r) => [r.url, r.site, null]), false)
})

test("pdfDocument lets long addresses wrap and keeps short columns on one line", async () => {
  const { pdfDocument } = await import("./pdf-html.ts")
  const html = pdfDocument({ title: "x", sections: [{ heading: "Pages", head: ["Page", "Status"], rows: [[`https://a.com/${"long-".repeat(40)}`, "200"]] }] })
  assert.match(html, /<td style="min-width:22ch">https/)
  assert.match(html, /<td style="white-space:nowrap">200/)
  assert.doesNotMatch(html, /td:first-child/)
})

test("pdfDocument escapes report text", async () => {
  const { pdfDocument } = await import("./pdf-html.ts")
  const html = pdfDocument({ title: "<b>x</b>", sections: [{ heading: "A", rows: [["<script>"]] }] })
  assert.ok(html.includes("&lt;b&gt;x&lt;/b&gt;"))
  assert.ok(!html.includes("<script>"))
})
