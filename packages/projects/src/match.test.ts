import assert from "node:assert/strict"
import { test } from "node:test"
import type { Project } from "./client.ts"
import { findMatch, matchLevel } from "./match.ts"
import { foundPlatform } from "./platform.ts"
import { folderName } from "./save-files.ts"

const p = (name: string, website = "", more: Partial<Project> = {}): Project => ({ id: name, name, client: "", kind: "project", status: "active", website, services: [], platform: "", driveFolderUrl: "", scanNotes: [], ...more })

test("the same address matches, with or without www", () => {
  assert.equal(matchLevel("https://www.example.com/about", p("Other", "https://example.com")), 3)
  assert.equal(matchLevel("https://staging.example.com", p("Other", "https://example.com")), 2)
  assert.equal(matchLevel("https://example.org", p("Other", "https://example.com")), 0)
})

test("an address that looks like the name matches", () => {
  assert.equal(matchLevel("https://acme-bakery.webflow.io", p("Acme Bakery Website")), 1)
  assert.equal(matchLevel("https://www.acmebakery.co.uk", p("SEO retainer", "", { client: "Acme Bakery Inc" })), 1)
  assert.equal(matchLevel("https://acmebakery-staging.vercel.app", p("Acme Bakery 2026")), 1)
})

test("shared hosts, short names and work words don't match", () => {
  assert.equal(matchLevel("https://one.webflow.io", p("Two", "https://two.webflow.io")), 0)
  assert.equal(matchLevel("https://webflow.io", p("Two", "https://two.webflow.io")), 0)
  assert.equal(matchLevel("https://best-website-design.com", p("Website Design")), 0)
  assert.equal(matchLevel("https://abcnews.com", p("ABC")), 0)
  assert.equal(matchLevel("not a url", p("Acme Bakery")), 0)
})

test("the best match comes first and dismissed ones are left out", () => {
  const list = [p("Acme Bakery"), p("Rebuild", "https://acmebakery.com"), p("Old", "https://acmebakery.com", { status: "done" })]
  assert.equal(findMatch("https://acmebakery.com", list)?.id, "Rebuild")
  assert.equal(findMatch("https://acmebakery.com", list, ["Rebuild"])?.id, "Old")
  assert.equal(findMatch("https://acmebakery.com", list, ["Rebuild", "Old", "Acme Bakery"]), null)
})

test("platforms map to the dashboard's choices", () => {
  assert.deepEqual(foundPlatform(["HubSpot", "Webflow"]), { choice: "Webflow", name: "Webflow" })
  assert.deepEqual(foundPlatform(["Wix"]), { choice: "Other", name: "Wix" })
  assert.equal(foundPlatform(["HubSpot"]), null)
  assert.equal(foundPlatform(undefined), null)
})

test("folder names sort by date", () => {
  assert.equal(folderName("https://www.example.com/a", "full", new Date(2026, 11, 30, 14, 5, 9)), "2026-12-30 140509 example.com full")
})
