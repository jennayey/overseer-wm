import { test } from "node:test"
import assert from "node:assert/strict"
import { discoverSite, sitemapLocs } from "./sitemap.ts"
import { parseUrlList, runQueue } from "./queue.ts"
import { pageKey } from "./links.ts"

test("sitemap index, robots Sitemap lines, same-site only", async () => {
  const files: Record<string, string> = {
    "https://a.com/robots.txt": "User-agent: *\nSitemap: https://a.com/index.xml",
    "https://a.com/llms.txt": "# A",
    "https://a.com/index.xml": "<sitemapindex><sitemap><loc>https://a.com/pages.xml</loc></sitemap></sitemapindex>",
    "https://a.com/pages.xml": "<urlset><url><loc>https://a.com/</loc></url><url><loc>https://www.a.com/about/</loc></url><url><loc>https://other.com/x</loc></url><url><loc>https://a.com/file.pdf</loc></url></urlset>",
  }
  const d = await discoverSite("https://a.com/", {
    fetcher: async (u) => (files[u] ? { ok: true, status: 200, text: files[u] } : { ok: false, status: 404, text: "" }),
  })
  assert.deepEqual(d.pages, ["https://a.com/", "https://www.a.com/about/"])
  assert.deepEqual(d.sitemaps, ["https://a.com/index.xml", "https://a.com/pages.xml"])
  assert.equal(d.llmsFound, true)
  assert.ok(d.robotsTxt?.includes("Sitemap"))
})

test("no robots or sitemap", async () => {
  const d = await discoverSite("https://b.com", { fetcher: async () => ({ ok: false, status: 404, text: "" }) })
  assert.deepEqual(d, { pages: [], sitemaps: [], robotsTxt: null, llmsFound: false })
  assert.deepEqual(sitemapLocs("<urlset><url><loc><![CDATA[https://b.com/a?x=1&amp;y=2]]></loc></url></urlset>").locs, ["https://b.com/a?x=1&y=2"])
})

test("queue runs with a limit and keeps going after a failure", async () => {
  let peak = 0
  let now = 0
  const r = await runQueue([1, 2, 3, 4, 5], async (n) => {
    now++
    peak = Math.max(peak, now)
    await new Promise((res) => setTimeout(res, 5))
    now--
    if (n === 3) throw new Error("boom")
    return n * 2
  }, { concurrency: 2 })
  assert.equal(peak, 2)
  assert.deepEqual(r.map((x) => (x.ok ? x.value : x.error)), [2, 4, "boom", 8, 10])
})

test("url list and page key", () => {
  assert.deepEqual(parseUrlList("a.com\nhttps://a.com/ , b.com  c.com\n\n"), ["a.com", "b.com", "c.com"])
  assert.equal(pageKey("https://www.a.com/x/#y"), "a.com/x")
})
