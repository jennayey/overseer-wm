import { test } from "node:test"
import assert from "node:assert/strict"
import { missingRows } from "./missing.ts"

test("nothing missing gives no rows, and unknown names are left out", () => {
  assert.deepEqual(missingRows([], "home"), [])
  assert.deepEqual(missingRows(["from_a_newer_version", "toString"], "home"), [])
})

test("groups by where to fix it, once each, and links to this app's settings", () => {
  const rows = missingRows(["gemini_api_key", "psi_api_key", "psi_api_key", "drive_parent"], "seekr")
  assert.deepEqual(rows.map((r) => [r.labels, r.href]), [
    [["PageSpeed Insights API key", "Gemini API key"], "/seekr/settings?tab=global"],
    [["Google Drive link for client folders"], "/dashboard/settings?tab=drive"],
  ])
  assert.equal(missingRows(["psi_api_key"], "home")[0].href, "/settings?tab=api")
})

test("what only Vercel can fix says so", () => {
  const [one] = missingRows(["trello_key"], "home")
  assert.match(one.how, /^In Vercel, set it in the Dashboard project/)
  assert.match(missingRows(["trello_key", "trello_token"], "home")[0].how, /set them/)
})
