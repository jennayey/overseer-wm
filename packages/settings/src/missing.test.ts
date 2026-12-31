import { test } from "node:test"
import assert from "node:assert/strict"
import { missingRows } from "./missing.ts"

test("nothing missing gives no rows, and unknown names are left out", () => {
  assert.deepEqual(missingRows([], "home"), [])
  assert.deepEqual(missingRows(["from_a_newer_version", "toString"], "home"), [])
})

test("lists each missing item once, and links to this app's settings", () => {
  const rows = missingRows(["gemini_api_key", "psi_api_key", "psi_api_key", "drive_parent"], "seekr")
  assert.deepEqual(rows.map((r) => [r.label, r.href]), [
    ["PageSpeed Insights API key", "/seekr/settings?tab=global"],
    ["Gemini API key", "/seekr/settings?tab=global"],
    ["Google Drive link for client folders", "/dashboard/settings?tab=drive"],
  ])
  assert.equal(missingRows(["psi_api_key"], "home")[0].href, "/settings?tab=api")
})

test("what only Vercel can fix says so", () => {
  assert.match(missingRows(["trello_key"], "home")[0].how, /^In Vercel, set it in the overseer-dashboard project/)
  assert.match(missingRows(["seekr_db"], "home")[0].how, /in the overseer-seeker project/)
})
