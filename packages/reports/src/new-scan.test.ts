import { test } from "node:test"
import assert from "node:assert/strict"
import { pageWindow } from "./pages.ts"
import { readUrls } from "./urls.ts"

test("page numbers slide with the current page", () => {
  assert.deepEqual(pageWindow(2, 9), { pages: [1, 2, 3, 4], before: false, after: true })
  assert.deepEqual(pageWindow(5, 9), { pages: [4, 5, 6, 7], before: true, after: true })
  assert.deepEqual(pageWindow(9, 9), { pages: [6, 7, 8, 9], before: true, after: false })
  assert.deepEqual(pageWindow(1, 2), { pages: [1, 2], before: false, after: false })
})

test("website box", () => {
  assert.deepEqual(readUrls("example.com\nhttps://example.com/, a.org/x nope"), { valid: ["https://example.com/", "https://a.org/x"], invalid: ["nope"] })
  assert.deepEqual(readUrls("  "), { valid: [], invalid: [] })
})
