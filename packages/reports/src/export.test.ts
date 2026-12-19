import { test } from "node:test"
import assert from "node:assert/strict"
import { exportBaseName, toCsv } from "./export.ts"

test("csv quotes every cell", () => {
  assert.equal(toCsv([["a", 'say "hi"'], [1, null]]), '"a","say ""hi"""\n"1",""')
})

test("base name", () => {
  assert.equal(exportBaseName("seekr", "https://www.example.com/x", "2026-12-19T03:00:00Z"), "seekr-www.example.com-2026-12-19")
  assert.equal(exportBaseName("seekr", "not a url", "2026-12-19"), "seekr-site-2026-12-19")
})
