import { test } from "node:test"
import assert from "node:assert/strict"
import { cleanZoneUrl, zoneOrigins } from "./zones.ts"

test("cleanZoneUrl adds https and drops the zone path and slashes", () => {
  assert.equal(cleanZoneUrl("seekr", "overseer-seeker.vercel.app"), "https://overseer-seeker.vercel.app")
  assert.equal(cleanZoneUrl("seekr", "https://overseer-seeker.vercel.app/seekr/"), "https://overseer-seeker.vercel.app")
  assert.equal(cleanZoneUrl("dashboard", "https://x.vercel.app/"), "https://x.vercel.app")
  assert.equal(cleanZoneUrl("dashboard", "  "), null)
})

test("a zone URL that points at the home app itself is left out", () => {
  const { origins, warnings } = zoneOrigins({
    VERCEL: "1",
    VERCEL_PROJECT_PRODUCTION_URL: "overseer-web.vercel.app",
    SEEKR_URL: "https://overseer-seeker.vercel.app",
    DASHBOARD_URL: "https://overseer-web.vercel.app/dashboard",
  })
  assert.equal(origins.seekr, "https://overseer-seeker.vercel.app")
  assert.equal(origins.dashboard, undefined)
  assert.ok(warnings.some((w) => w.includes("DASHBOARD_URL points at this home app")))
  assert.ok(warnings.some((w) => w.includes("SUPERTOOL_URL is not set")))
})

test("locally, unset zones use the dev ports", () => {
  assert.equal(zoneOrigins({}).origins.dashboard, "http://localhost:3002")
})
