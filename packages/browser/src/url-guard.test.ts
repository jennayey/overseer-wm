import { test } from "node:test"
import assert from "node:assert/strict"
import { assertPublicUrl, normalizeInputUrl } from "./url-guard.ts"

test("adds https and drops the hash", () => {
  assert.equal(normalizeInputUrl(" example.com/a#x ").toString(), "https://example.com/a")
})

test("blocks private and local addresses", () => {
  for (const u of ["http://localhost", "http://127.0.0.1:8080", "http://10.1.2.3", "http://192.168.0.1", "http://172.20.0.1", "http://[::1]/", "http://printer.local"]) {
    assert.throws(() => assertPublicUrl(new URL(u), {}), /Private/, u)
  }
  assert.throws(() => assertPublicUrl(new URL("ftp://example.com"), {}), /http/)
})

test("allows public sites, and private ones when allowed", () => {
  assert.doesNotThrow(() => assertPublicUrl(new URL("https://example.com"), {}))
  assert.doesNotThrow(() => assertPublicUrl(new URL("http://localhost"), { OVERSEER_ALLOW_PRIVATE: "1" }))
})
