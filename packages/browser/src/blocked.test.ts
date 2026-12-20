import { test } from "node:test"
import assert from "node:assert/strict"
import { detectBlockedSite, explainNavigationError } from "./blocked.ts"

test("challenge pages are detected, normal CF sites are not", () => {
  assert.equal(detectBlockedSite("<html><head><title>Just a moment...</title></head><body>cf-chl</body><script src=/cdn-cgi/challenge-platform cloudflare></script></html>")?.type, "cloudflare")
  assert.equal(detectBlockedSite(`<html><head><title>Acme</title></head><body>${"Real content. ".repeat(400)}<form>captcha</form></body></html>`), null)
  assert.equal(detectBlockedSite("<html><head><title>Access Denied</title></head><body>You don't have permission</body></html>")?.type, "bot-blocked")
})

test("navigation errors in plain words", () => {
  assert.match(explainNavigationError("net::ERR_NAME_NOT_RESOLVED at https://x") ?? "", /does not resolve/)
  assert.equal(explainNavigationError("weird"), null)
})
